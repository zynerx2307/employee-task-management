const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8000";

export async function loginUser(email, password) {
  const formData = new URLSearchParams();

  formData.append("username", email);
  formData.append("password", password);

  const response = await fetch(
    `${API_BASE_URL}/api/v1/auth/login`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: formData,
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail || "Login failed");
  }

  const profileResponse = await fetch(
    `${API_BASE_URL}/api/v1/auth/me`,
    {
      headers: {
        Authorization: `Bearer ${data.access_token}`,
      },
    }
  );

  const profile = await profileResponse.json();

  if (!profileResponse.ok) {
    throw new Error(profile.detail || "Unable to load user profile");
  }

  if (!["Admin", "Employee"].includes(profile.role)) {
    throw new Error("Your account has an unsupported role");
  }

  return {
    token: data.access_token,
    user: profile,
  };
}