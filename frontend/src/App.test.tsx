import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { useAuth } from "./auth/useAuth";

const fetchMock = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  } as Response;
}

function renderApp(initialPath = "/login", children?: ReactNode) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <AuthProvider>
        <App />
        {children}
      </AuthProvider>
    </MemoryRouter>
  );
}

function AuthenticatedRequestProbe() {
  const { request } = useAuth();

  return (
    <button type="button" onClick={() => void request("/api/bookings/me").catch(() => undefined)}>
      Load protected data
    </button>
  );
}

describe("EventHub authentication", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("redirects unauthenticated visitors from protected navigation to login", async () => {
    renderApp("/app");

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("signs in through the backend and protects the account page", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        accessToken: "test-access-token",
        tokenType: "Bearer",
        expiresIn: 900,
        user: { id: "user-1", email: "alex@example.com", role: "USER" }
      })
    );
    const user = userEvent.setup();
    renderApp();

    await user.type(screen.getByLabelText("Email address"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery staple");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Find your next event" })).toBeInTheDocument();
    expect(screen.getAllByText("alex@example.com")).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "alex@example.com",
          password: "correct horse battery staple"
        })
      })
    );
    expect(sessionStorage.getItem("eventhub.accessToken")).toBeNull();
  });

  it("allows demo credentials shorter than the registration password minimum", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        accessToken: "test-access-token",
        tokenType: "Bearer",
        expiresIn: 900,
        user: { id: "user-1", email: "user@eventhub.com", role: "USER" }
      })
    );
    const user = userEvent.setup();
    renderApp();

    await user.type(screen.getByLabelText("Email address"), "user@eventhub.com");
    await user.type(screen.getByLabelText("Password"), "User123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Find your next event" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/login",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ email: "user@eventhub.com", password: "User123" })
      })
    );
  });

  it("attaches the in-memory token to authenticated API requests", async () => {
    fetchMock
      .mockResolvedValueOnce(
        jsonResponse({
          accessToken: "test-access-token",
          tokenType: "Bearer",
          expiresIn: 900,
          user: { id: "user-1", email: "alex@example.com", role: "USER" }
        })
      )
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]));
    const user = userEvent.setup();
    renderApp("/login", <AuthenticatedRequestProbe />);

    await user.type(screen.getByLabelText("Email address"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery staple");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("heading", { name: "Find your next event" });
    await user.click(screen.getByRole("button", { name: "Load protected data" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const requestHeaders = new Headers(fetchMock.mock.calls[2]?.[1]?.headers);
    expect(requestHeaders.get("Authorization")).toBe("Bearer test-access-token");
  });

  it("shows a clear backend error when login fails", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "Invalid email or password." }, 401));
    const user = userEvent.setup();
    renderApp();

    await user.type(screen.getByLabelText("Email address"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong password value");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
  });

  it("shows loading feedback while login is in progress", async () => {
    let resolveResponse: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveResponse = resolve;
      })
    );
    const user = userEvent.setup();
    renderApp();

    await user.type(screen.getByLabelText("Email address"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery staple");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    const loadingButton = screen.getByRole("button", { name: "Signing in..." });
    expect(loadingButton).toBeDisabled();
    resolveResponse(
      jsonResponse({
        accessToken: "test-access-token",
        tokenType: "Bearer",
        expiresIn: 900,
        user: { id: "user-1", email: "alex@example.com", role: "USER" }
      })
    );
    await screen.findByRole("heading", { name: "Find your next event" });
  });

  it("validates registration fields before making a backend request", async () => {
    const user = userEvent.setup();
    renderApp("/register");

    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "short");
    await user.type(screen.getByLabelText("Confirm password"), "different");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Use at least 12 characters for your password.")).toBeInTheDocument();
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("creates an account through the backend and prompts the user to sign in", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ id: "user-2", email: "new@example.com", role: "USER" }, 201)
    );
    const user = userEvent.setup();
    renderApp("/register");

    await user.type(screen.getByLabelText("Email address"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "a secure password 123");
    await user.type(screen.getByLabelText("Confirm password"), "a secure password 123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Your account is ready. Sign in to continue.");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/register",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          email: "new@example.com",
          password: "a secure password 123"
        })
      })
    );
  });

  it("shows a clear backend error when registration fails", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ error: "An account with this email already exists." }, 409)
    );
    const user = userEvent.setup();
    renderApp("/register");

    await user.type(screen.getByLabelText("Email address"), "existing@example.com");
    await user.type(screen.getByLabelText("Password"), "a secure password 123");
    await user.type(screen.getByLabelText("Confirm password"), "a secure password 123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An account with this email already exists."
    );
  });

  it("shows loading feedback while registration is in progress", async () => {
    let resolveResponse: (response: Response) => void = () => undefined;
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveResponse = resolve;
      })
    );
    const user = userEvent.setup();
    renderApp("/register");

    await user.type(screen.getByLabelText("Email address"), "new@example.com");
    await user.type(screen.getByLabelText("Password"), "a secure password 123");
    await user.type(screen.getByLabelText("Confirm password"), "a secure password 123");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    const loadingButton = screen.getByRole("button", { name: "Creating account..." });
    expect(loadingButton).toBeDisabled();
    resolveResponse(
      jsonResponse({ id: "user-2", email: "new@example.com", role: "USER" }, 201)
    );
    await screen.findByRole("heading", { name: "Welcome back" });
  });

  it("clears the in-memory session when the user signs out", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        accessToken: "test-access-token",
        tokenType: "Bearer",
        expiresIn: 900,
        user: { id: "user-1", email: "alex@example.com", role: "USER" }
      })
    );
    const user = userEvent.setup();
    renderApp();

    await user.type(screen.getByLabelText("Email address"), "alex@example.com");
    await user.type(screen.getByLabelText("Password"), "correct horse battery staple");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("heading", { name: "Find your next event" });
    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });
});
