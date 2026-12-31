const SUPABASE_URL = "https://mvsyisfgvpfprrbuqrgn.supabase.co";
const SUPABASE_KEY = "sb_publishable_NVvAtGpNdm4GPCfG-scIAA_PrkgzTBD";

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY,
  {
    auth: {
      flowType: "implicit",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true
    }
  }
);

const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginForm = document.getElementById("loginForm");
const foodForm = document.getElementById("foodForm");
const adminFoodList = document.getElementById("adminFoodList");

let editingFood = null;
let currentImagePath = null;

function message(id, text) {
  document.getElementById(id).textContent = text;
}


let recoveryMode = false;

async function checkLogin() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    message("loginMessage", error.message);
    return;
  }

  if (recoveryMode) return;

  if (data.session) {
    loginSection.hidden = true;
    dashboardSection.hidden = false;
    await loadAdminFoods();
  } else {
    loginSection.hidden = false;
    dashboardSection.hidden = true;
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  message("loginMessage", "Signing in...");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  message("loginMessage", "Checking login details...");
const { error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message("loginMessage", error.message);
    return;
  }

  loginForm.reset();
  await checkLogin();
});
const forgotPasswordLink = document.getElementById("forgotPasswordLink");

forgotPasswordLink.addEventListener("click", async event => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();

  if (!email) {
    message("loginMessage", "Enter your email address first.");
    return;
  }

  message("loginMessage", "Sending password reset email...");

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: "https://mcmacdon-restaurant.netlify.app/admin.html"
  });

  if (error) {
    message("loginMessage", error.message);
    return;
  }

  message("loginMessage", "Password reset email sent. Check your inbox.");
});
document.getElementById("logoutButton").addEventListener("click", async () => {
  await supabase.auth.signOut();
  await checkLogin();
});

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    recoveryMode = true;
    loginSection.hidden = true;
    dashboardSection.hidden = true;
    document.getElementById("resetPasswordSection").hidden = false;
  }
});

function publicImage(path) {
  if (!path) return "";

  return supabase.storage
    .from("food-images")
    .getPublicUrl(path).data.publicUrl;
}

async function loadAdminFoods() {
  adminFoodList.textContent = "Loading food...";

  const { data, error } = await supabase
    .from("foods")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    adminFoodList.textContent = "Could not load food: " + error.message;
    return;
  }

  if (!data.length) {
    adminFoodList.textContent = "No food added yet.";
    return;
  }

  adminFoodList.innerHTML = data.map(food => `
    <div class="admin-food">
      ${food.image_path
        ? `<img src="${publicImage(food.image_path)}" alt="">`
        : ""}
      <div>
        <h3>${escapeHTML(food.name)}</h3>
        <p>฿${Number(food.price).toLocaleString()}</p>
        <p>${food.available ? "Available" : "Sold out"}</p>
        <button type="button" data-action="edit" data-id="${food.id}">
          Edit
        </button>
        <button type="button" data-action="toggle" data-id="${food.id}">
          ${food.available ? "Mark Sold Out" : "Mark Available"}
        </button>
        <button type="button" data-action="delete" data-id="${food.id}">
          Delete
        </button>
      </div>
    </div>
  `).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

foodForm.addEventListener("submit", async event => {
  event.preventDefault();

  message("foodMessage", "Saving food...");

  const name = document.getElementById("foodName").value.trim();
  const price = Number(document.getElementById("foodPrice").value);
  const category = document.getElementById("foodCategory").value.trim() || "Other";
  const description = document.getElementById("foodDescription").value.trim();
  const imageFile = document.getElementById("foodImage").files[0];

  if (!name || !description || !Number.isFinite(price) || price < 0) {
    message("foodMessage", "Please enter valid food details.");
    return;
  }

  let imagePath = currentImagePath;

  if (imageFile) {
    if (!imageFile.type.startsWith("image/") || imageFile.size > 5 * 1024 * 1024) {
      message("foodMessage", "Choose an image under 5 MB.");
      return;
    }

    const safeName = imageFile.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    imagePath = `${crypto.randomUUID()}-${safeName}`;

    const { error: uploadError } = await supabase.storage
      .from("food-images")
      .upload(imagePath, imageFile, { upsert: false });

    if (uploadError) {
      message("foodMessage", "Image upload failed: " + uploadError.message);
      return;
    }
  }

  const food = {
    name,
    price,
    category,
    description,
    image_path: imagePath,
    available: true
  };

  let result;

  if (editingFood) {
    delete food.available;

    result = await supabase
      .from("foods")
      .update(food)
      .eq("id", editingFood);
  } else {
    result = await supabase
      .from("foods")
      .insert(food);
  }

  if (result.error) {
    message("foodMessage", "Could not save food: " + result.error.message);
    return;
  }

  foodForm.reset();
  editingFood = null;
  currentImagePath = null;
  document.getElementById("imagePreview").hidden = true;
  document.getElementById("formHeading").textContent = "Add New Food";
  document.getElementById("cancelEdit").hidden = true;

  message("foodMessage", "Food saved successfully!");
  await loadAdminFoods();
});

adminFoodList.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;

  const id = button.dataset.id;
  const action = button.dataset.action;

  const { data: food, error } = await supabase
    .from("foods")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    message("foodMessage", error.message);
    return;
  }

  if (action === "toggle") {
    const { error } = await supabase
      .from("foods")
      .update({ available: !food.available })
      .eq("id", id);

    if (error) message("foodMessage", error.message);
  }

  if (action === "delete") {
    if (!confirm(`Delete ${food.name}?`)) return;

    const { error } = await supabase
      .from("foods")
      .delete()
      .eq("id", id);

    if (error) message("foodMessage", error.message);

    if (!error && food.image_path) {
      await supabase.storage
        .from("food-images")
        .remove([food.image_path]);
    }
  }

  if (action === "edit") {
    editingFood = id;
    currentImagePath = food.image_path;

    document.getElementById("foodName").value = food.name;
    document.getElementById("foodPrice").value = food.price;
    document.getElementById("foodCategory").value = food.category || "";
    document.getElementById("foodDescription").value = food.description;
    document.getElementById("foodImage").value = "";

    const preview = document.getElementById("imagePreview");

    if (food.image_path) {
      preview.src = publicImage(food.image_path);
      preview.hidden = false;
    } else {
      preview.hidden = true;
    }

    document.getElementById("formHeading").textContent = "Edit Food";
    document.getElementById("cancelEdit").hidden = false;

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  await loadAdminFoods();
});

document.getElementById("cancelEdit").addEventListener("click", () => {
  editingFood = null;
  currentImagePath = null;
  foodForm.reset();
  document.getElementById("imagePreview").hidden = true;
  document.getElementById("formHeading").textContent = "Add New Food";
  document.getElementById("cancelEdit").hidden = true;
  message("foodMessage", "");
});

document.getElementById("foodImage").addEventListener("change", event => {
  const file = event.target.files[0];
  const preview = document.getElementById("imagePreview");

  if (file) {
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  }
});
const resetPasswordForm = document.getElementById("resetPasswordForm");

if (resetPasswordForm) {
  resetPasswordForm.addEventListener("submit", async event => {
    event.preventDefault();

    const newPassword = document.getElementById("newPassword").value;

    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });

    const resetMessage = document.getElementById("resetMessage");

    if (error) {
      resetMessage.textContent = error.message;
      return;
    }

    resetMessage.textContent = "Password updated successfully. Please sign in.";

    await supabase.auth.signOut();

    document.getElementById("resetPasswordSection").hidden = true;
    loginSection.hidden = false;
  });
}

supabase.auth.onAuthStateChange((event, session) => {
  if (event === "PASSWORD_RECOVERY") {
    recoveryMode = true;

    document.getElementById("loginSection").hidden = true;
    document.getElementById("dashboardSection").hidden = true;
    document.getElementById("resetPasswordSection").hidden = false;
  }
});
checkLogin();
