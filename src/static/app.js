document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  const loginForm = document.getElementById("login-form");
  const registerForm = document.getElementById("register-form");
  const authInfo = document.getElementById("auth-info");
  const loginPanel = document.getElementById("login-panel");
  const welcomeMessage = document.getElementById("welcome-message");
  const logoutButton = document.getElementById("logout-button");
  const dashboardContainer = document.getElementById("dashboard-container");
  const dashboardContent = document.getElementById("dashboard-content");

  let currentUser = null;
  let authToken = localStorage.getItem("authToken");

  function showMessage(text, type = "info") {
    messageDiv.textContent = text;
    messageDiv.className = type;
    messageDiv.classList.remove("hidden");
    setTimeout(() => {
      messageDiv.classList.add("hidden");
    }, 5000);
  }

  function getAuthHeaders() {
    return authToken ? { Authorization: `Bearer ${authToken}` } : undefined;
  }

  async function fetchCurrentUser() {
    if (!authToken) {
      currentUser = null;
      renderAuthState();
      return;
    }

    try {
      const response = await fetch("/me", {
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        localStorage.removeItem("authToken");
        authToken = null;
        currentUser = null;
        renderAuthState();
        return;
      }

      currentUser = await response.json();
      renderAuthState();
    } catch (error) {
      console.error("Error fetching current user:", error);
      currentUser = null;
      authToken = null;
      localStorage.removeItem("authToken");
      renderAuthState();
    }
  }

  function renderAuthState() {
    if (currentUser) {
      authInfo.classList.remove("hidden");
      loginPanel.classList.add("hidden");
      welcomeMessage.textContent = `Logged in as ${currentUser.email} (${currentUser.role})`;
      dashboardContainer.classList.remove("hidden");
      updateSignupForm();
      renderDashboard();
    } else {
      authInfo.classList.add("hidden");
      loginPanel.classList.remove("hidden");
      dashboardContainer.classList.add("hidden");
      updateSignupForm();
      dashboardContent.innerHTML = "";
    }
  }

  function renderDashboard() {
    if (!currentUser) {
      dashboardContent.innerHTML = "";
      return;
    }

    if (currentUser.role === "admin") {
      dashboardContent.innerHTML = `
        <div class="dashboard-card">
          <p><strong>Admin Dashboard</strong></p>
          <p>Use this area to manage student signups and view activity participation.</p>
        </div>
      `;
    } else {
      dashboardContent.innerHTML = `
        <div class="dashboard-card">
          <p><strong>Student Profile</strong></p>
          <p><strong>Email:</strong> ${currentUser.email}</p>
          <p><strong>Role:</strong> Student</p>
          <p>Sign up for activities and manage your own enrollments below.</p>
        </div>
      `;
    }
  }

  function updateSignupForm() {
    const emailInput = document.getElementById("email");
    if (currentUser && currentUser.role === "student") {
      emailInput.value = currentUser.email;
      emailInput.disabled = true;
    } else {
      emailInput.disabled = false;
      if (!authToken) {
        emailInput.value = "";
      }
    }
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML = "<option value=\"\">-- Select an activity --</option>";

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;
        const participantItems = details.participants
          .map((email) => {
            const canDelete =
              currentUser &&
              (currentUser.role === "admin" || currentUser.email === email);
            return `<li><span class="participant-email">${email}</span>$
              ${canDelete ? `<button class="delete-btn" data-activity="${name}" data-email="${email}">❌</button>` : ""}
            </li>`;
          })
          .join("");

        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
                <h5>Participants:</h5>
                <ul class="participants-list">${participantItems}</ul>
              </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      document.querySelectorAll(".delete-btn").forEach((button) => {
        button.addEventListener("click", handleUnregister);
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.target;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    if (!authToken) {
      showMessage("You must be logged in to unregister.", "error");
      return;
    }

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json();
      if (response.ok) {
        showMessage(result.message, "success");
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to unregister. Please try again.", "error");
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    if (!authToken) {
      showMessage("You must be logged in to sign up.", "error");
      return;
    }

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          headers: getAuthHeaders(),
        }
      );

      const result = await response.json();
      if (response.ok) {
        showMessage(result.message, "success");
        signupForm.reset();
        updateSignupForm();
        fetchActivities();
      } else {
        showMessage(result.detail || "An error occurred", "error");
      }
    } catch (error) {
      showMessage("Failed to sign up. Please try again.", "error");
      console.error("Error signing up:", error);
    }
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("login-email").value;
    const password = document.getElementById("login-password").value;

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();
      if (response.ok) {
        authToken = result.token;
        localStorage.setItem("authToken", authToken);
        await fetchCurrentUser();
        fetchActivities();
        showMessage("Logged in successfully.", "success");
      } else {
        showMessage(result.detail || "Login failed.", "error");
      }
    } catch (error) {
      showMessage("Login request failed. Please try again.", "error");
      console.error("Error logging in:", error);
    }
  });

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("register-email").value;
    const password = document.getElementById("register-password").value;

    try {
      const response = await fetch("/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();
      if (response.ok) {
        showMessage("Student account registered. Please log in.", "success");
        registerForm.reset();
      } else {
        showMessage(result.detail || "Registration failed.", "error");
      }
    } catch (error) {
      showMessage("Registration request failed. Please try again.", "error");
      console.error("Error registering:", error);
    }
  });

  logoutButton.addEventListener("click", () => {
    authToken = null;
    currentUser = null;
    localStorage.removeItem("authToken");
    renderAuthState();
    fetchActivities();
    showMessage("Logged out successfully.", "info");
  });

  fetchCurrentUser().then(fetchActivities);
});
