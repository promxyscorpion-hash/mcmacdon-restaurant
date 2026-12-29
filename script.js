const SUPABASE_URL =
  "https://mvsyisfgvpfprrbuqrgn.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_NVvAtGpNdm4GPCfG-scIAA_PrkgzTBD";

const RESTAURANT_WHATSAPP = "2348035681930";

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

let foods = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

async function loadFoods() {
  const menuGrid = document.getElementById("menuGrid");

  menuGrid.innerHTML = "<p>Loading our menu...</p>";

  const { data, error } = await supabase
    .from("foods")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    menuGrid.innerHTML =
      "<p>Sorry, the menu could not load. Please try again later.</p>";
    console.error(error);
    return;
  }

  foods = data || [];

  if (foods.length === 0) {
    menuGrid.innerHTML =
      "<p>Our menu is being prepared. Please check back soon.</p>";
    return;
  }

  menuGrid.innerHTML = foods.map((food, index) => {
    const imageUrl = food.image_path
      ? supabase.storage.from("food-images")
          .getPublicUrl(food.image_path).data.publicUrl
      : "";

    return `
      <article class="food-card" data-food-index="${index}" role="button" tabindex="0">
        ${imageUrl
          ? `<img src="${escapeHTML(imageUrl)}" alt="${escapeHTML(food.name)}">`
          : `<div class="food-image-placeholder">Food photo coming soon</div>`
        }
        <div class="food-info">
          <h3>${escapeHTML(food.name)}</h3>
          <p>${escapeHTML(food.description)}</p>
          <p class="price">฿${Number(food.price).toLocaleString()}</p>
          <p>${food.available ? "Available" : "Sold Out"}</p>
        </div>
      </article>
    `;
  }).join("");
}

function openFoodModal(index) {
  const food = foods[index];
  if (!food) return;

  const modal = document.getElementById("foodModal");
  const image = document.getElementById("modalFoodImage");
  const orderButton = document.getElementById("modalOrderButton");

  image.src = food.image_path
    ? supabase.storage.from("food-images")
        .getPublicUrl(food.image_path).data.publicUrl
    : "";

  image.alt = food.name;

  document.getElementById("modalFoodName").textContent = food.name;
  document.getElementById("modalFoodDescription").textContent =
    food.description;

  document.getElementById("modalFoodPrice").textContent =
    `฿${Number(food.price).toLocaleString()}`;

  document.getElementById("modalFoodStatus").textContent =
    food.available ? "Available" : "Sold Out";

  if (food.available) {
    const message = `Hello MCMACDON RESTAURANT, I would like to order ${food.name}. Price: ฿${food.price}.`;

    orderButton.href =
      `https://wa.me/${RESTAURANT_WHATSAPP}?text=${encodeURIComponent(message)}`;

    orderButton.style.display = "inline-block";
    orderButton.textContent = "Order on WhatsApp";
  } else {
    orderButton.style.display = "none";
  }

  modal.hidden = false;
}

document.getElementById("menuGrid").addEventListener("click", event => {
  const card = event.target.closest(".food-card");
  if (card) openFoodModal(Number(card.dataset.foodIndex));
});

document.getElementById("menuGrid").addEventListener("keydown", event => {
  if (event.key !== "Enter" && event.key !== " ") return;

  const card = event.target.closest(".food-card");
  if (card) {
    event.preventDefault();
    openFoodModal(Number(card.dataset.foodIndex));
  }
});

document.getElementById("closeFoodModal").addEventListener("click", () => {
  document.getElementById("foodModal").hidden = true;
});

document.getElementById("foodModal").addEventListener("click", event => {
  if (event.target.id === "foodModal") {
    event.currentTarget.hidden = true;
  }
});

loadFoods();
