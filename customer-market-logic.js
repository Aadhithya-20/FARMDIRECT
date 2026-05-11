const socket = io();

let allFarmers = [];
let allCrops = [];
let allOrders = [];
let allChats = [];

let cart = JSON.parse(localStorage.getItem("farmdirect_customer_cart") || "[]");
let customerPhoneMemory = localStorage.getItem("farmdirect_customer_phone") || "";

const marketGrid = document.getElementById("marketGrid");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const cartPanel = document.getElementById("cartPanel");
const overlay = document.getElementById("overlay");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartTotal = document.getElementById("cartTotal");
const orderForm = document.getElementById("orderForm");
const customerOrdersList = document.getElementById("customerOrdersList");
const chatMessages = document.getElementById("chatMessages");
const customerChatForm = document.getElementById("customerChatForm");
const toastBox = document.getElementById("toast");

document.getElementById("orderCustomerPhone").value = customerPhoneMemory;

function showToast(message) {
  toastBox.textContent = message;
  toastBox.classList.add("show");

  setTimeout(() => {
    toastBox.classList.remove("show");
  }, 2200);
}

function saveCart() {
  localStorage.setItem("farmdirect_customer_cart", JSON.stringify(cart));
  renderCart();
}

function renderMarket() {
  const searchValue = searchInput.value.toLowerCase().trim();
  const categoryValue = categoryFilter.value;

  const filtered = allCrops.filter(crop => {
    const matchSearch =
      crop.name.toLowerCase().includes(searchValue) ||
      crop.farmerName.toLowerCase().includes(searchValue) ||
      crop.farmerLocation.toLowerCase().includes(searchValue);

    const matchCategory =
      categoryValue === "All" || crop.category === categoryValue;

    return matchSearch && matchCategory;
  });

  document.getElementById("availableProductCount").textContent = allCrops.length;
  document.getElementById("farmerCount").textContent = allFarmers.length;

  if (!filtered.length) {
    marketGrid.innerHTML = `<div class="empty">No products available yet. Open farmer site and add crops.</div>`;
    return;
  }

  marketGrid.innerHTML = filtered.map(crop => `
    <div class="crop-card">
      <img src="${crop.image}" class="crop-img" alt="${crop.name}">

      <div class="crop-body">
        <span class="category">${crop.category}</span>
        <h3>${crop.name}</h3>
        <div class="price">₹${crop.price}/${crop.unit}</div>
        <p class="meta">👨‍🌾 ${crop.farmerName}</p>
        <p class="meta">📍 ${crop.farmerLocation}</p>
        <p class="meta">📦 Available: ${crop.quantity} ${crop.unit}</p>
        <p class="meta">${crop.description}</p>

        <div class="qty-box">
          <label>Qty</label>
          <input type="number" id="qty_${crop.id}" value="1" min="1" max="${crop.quantity}">
        </div>

        <div class="card-actions">
          <button class="small-btn accept" onclick="addToCart('${crop.id}')">Add to Cart</button>
          <button class="small-btn reject" onclick="buyNow('${crop.id}')">Buy Now</button>
        </div>
      </div>
    </div>
  `).join("");
}

function addToCart(cropId) {
  const crop = allCrops.find(item => item.id === cropId);

  if (!crop) return;

  const qtyInput = document.getElementById(`qty_${cropId}`);
  const qty = Number(qtyInput.value || 1);

  if (qty < 1) {
    showToast("Quantity should be at least 1");
    return;
  }

  if (qty > crop.quantity) {
    showToast("Quantity exceeds available stock");
    return;
  }

  const exists = cart.find(item => item.cropId === cropId);

  if (exists) {
    exists.quantity += qty;
  } else {
    cart.push({
      cropId: crop.id,
      cropName: crop.name,
      cropImage: crop.image,
      farmerId: crop.farmerId,
      farmerName: crop.farmerName,
      price: crop.price,
      unit: crop.unit,
      quantity: qty
    });
  }

  saveCart();
  showToast(`${crop.name} added to cart`);
}

function buyNow(cropId) {
  addToCart(cropId);
  openCart();
}

function removeFromCart(cropId) {
  cart = cart.filter(item => item.cropId !== cropId);
  saveCart();
}

function changeCartQty(cropId, change) {
  const item = cart.find(i => i.cropId === cropId);

  if (!item) return;

  item.quantity += change;

  if (item.quantity <= 0) {
    removeFromCart(cropId);
    return;
  }

  saveCart();
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  cartCount.textContent = count;
  cartTotal.textContent = `₹${total}`;

  if (!cart.length) {
    cartItems.innerHTML = `<div class="empty">Cart is empty.</div>`;
    return;
  }

  cartItems.innerHTML = cart.map(item => `
    <div class="cart-line">
      <img src="${item.cropImage}" alt="${item.cropName}">

      <div>
        <h4>${item.cropName}</h4>
        <p class="meta">${item.farmerName}</p>
        <p class="meta">₹${item.price}/${item.unit}</p>

        <div class="card-actions">
          <button class="small-btn" onclick="changeCartQty('${item.cropId}', -1)">−</button>
          <b>${item.quantity}</b>
          <button class="small-btn" onclick="changeCartQty('${item.cropId}', 1)">+</button>
        </div>
      </div>

      <button class="small-btn reject" onclick="removeFromCart('${item.cropId}')">Remove</button>
    </div>
  `).join("");
}

function openCart() {
  cartPanel.classList.add("active");
  overlay.classList.add("active");
}

function closeCart() {
  cartPanel.classList.remove("active");
  overlay.classList.remove("active");
}

document.getElementById("openCartBtn").addEventListener("click", openCart);
document.getElementById("closeCartBtn").addEventListener("click", closeCart);
overlay.addEventListener("click", closeCart);

orderForm.addEventListener("submit", event => {
  event.preventDefault();

  if (!cart.length) {
    showToast("Cart is empty");
    return;
  }

  const customerName = document.getElementById("orderCustomerName").value.trim();
  const customerPhone = document.getElementById("orderCustomerPhone").value.trim();
  const customerAddress = document.getElementById("orderCustomerAddress").value.trim();

  if (!customerName || !customerPhone || !customerAddress) {
    showToast("Fill all order details");
    return;
  }

  localStorage.setItem("farmdirect_customer_phone", customerPhone);
  customerPhoneMemory = customerPhone;

  cart.forEach(item => {
    socket.emit("order:place", {
      cropId: item.cropId,
      customerName,
      customerPhone,
      customerAddress,
      quantity: item.quantity
    });
  });

  cart = [];
  saveCart();
  orderForm.reset();
  closeCart();

  showToast("Order placed successfully");
});

function renderCustomerOrders() {
  const phone = customerPhoneMemory;

  if (!phone) {
    customerOrdersList.innerHTML = `<div class="empty">Place an order to see your order status here.</div>`;
    document.getElementById("customerOrderCount").textContent = 0;
    return;
  }

  const myOrders = allOrders.filter(order => order.customerPhone === phone);

  document.getElementById("customerOrderCount").textContent = myOrders.length;

  if (!myOrders.length) {
    customerOrdersList.innerHTML = `<div class="empty">No orders found for your number yet.</div>`;
    return;
  }

  customerOrdersList.innerHTML = myOrders.map(order => `
    <div class="order-card">
      <img src="${order.cropImage}" alt="${order.cropName}">

      <div>
        <h3>${order.cropName}</h3>
        <p class="meta">Farmer: ${order.farmerName}</p>
        <p class="meta">Quantity: ${order.quantity}</p>
        <p class="meta">Total: ₹${order.total}</p>
        <p class="meta">Placed: ${order.placedAt}</p>
        <span class="status ${order.status}">${order.status}</span>
      </div>
    </div>
  `).join("");
}

function renderChat() {
  if (!allChats.length) {
    chatMessages.innerHTML = `<div class="empty">No messages yet.</div>`;
    return;
  }

  chatMessages.innerHTML = allChats.map(msg => `
    <div class="chat-msg ${msg.role === "customer" ? "customer" : "farmer"}">
      <b>${msg.sender}</b>
      <p>${msg.text}</p>
      <small>${msg.time}</small>
    </div>
  `).join("");

  chatMessages.scrollTop = chatMessages.scrollHeight;
}

customerChatForm.addEventListener("submit", event => {
  event.preventDefault();

  const name = document.getElementById("customerNameForChat").value.trim();
  const input = document.getElementById("customerChatInput");

  socket.emit("chat:send", {
    sender: name,
    role: "customer",
    text: input.value.trim()
  });

  input.value = "";
});

searchInput.addEventListener("input", renderMarket);
categoryFilter.addEventListener("change", renderMarket);

socket.on("state:update", state => {
  allFarmers = state.farmers || [];
  allCrops = state.crops || [];
  allOrders = state.orders || [];
  allChats = state.chats || [];

  renderMarket();
  renderCart();
  renderCustomerOrders();
  renderChat();
});

renderCart();
renderCustomerOrders();