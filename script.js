const SUPABASE_URL =
  "https://mvsyisfgvpfprrbuqrgn.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_NVvAtGpNdm4GPCfG-scIAA_PrkgzTBD";

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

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

  if (!data || data.length === 0) {
    menuGrid.innerHTML =
      "<p>Our menu is being prepared. Please check back soon.</p>";
    return;
  }

  menuGrid.innerHTML = data.map(food => {
    const imageUrl = food.image_path
      ? supabase.storage
          .from("food-images")
          .getPublicUrl(food.image_path).data.publicUrl
      : "";

    return `
      <article class="food-card">
        <img
          src="${imageUrl}"
          alt="${food.name}"
        >
        <div class="food-info">
          <h3>${food.name}</h3>
          <p>${food.description}</p>
          <p class="price">฿${Number(food.price).toLocaleString()}</p>
          <p>${food.available ? "Available" : "Sold Out"}</p>
        </div>
      </article>
    `;
  }).join("");
}

loadFoods();
