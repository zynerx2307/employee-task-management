import { useNavigate } from "react-router-dom";

function LogoutButton() {
  const navigate = useNavigate();

  function handleLogout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");

    navigate("/login", { replace: true });
  }

  return (
    <button
      type="button"
      className="logout-small"
      onClick={handleLogout}
    >
      ↪ Logout
    </button>
  );
}

export default LogoutButton;