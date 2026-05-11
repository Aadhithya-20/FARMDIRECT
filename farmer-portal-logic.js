const socket = io();

let currentFarmer = JSON.parse(localStorage.getItem("farmdirect_current_farmer") || "null");

let allCrops = [];
let allOrders = [];
let allChats = [];

const farmerLoginForm = document.getElementById("farmerLoginForm");
const cropForm = document.getElementById("cropForm");
const farmerStatus = document.getElementById("farmerStatus");
const myCropsGrid = document.getElementById("myCropsGrid");
const ordersList = document.getElementById("ordersList");
const chatMessages = document.getElementById("chatMessages");
const farmerChatForm = document.getElementById("farmerChatForm");
const toastBox = document.getElementById("toast");

function showToast(message) {
  toastBox.textContent = message;
  toastBox.classList.add("show");

  setTimeout(() => {
    toastBox.classList.remove("show");
  }, 2200);
}

function updateFarmerStatus() {
  if (!currentFarmer) {
    farmerStatus.textContent = "Not logged in yet.";
    return;
  }

  farmerStatus.textContent = `Logged in as ${currentFarmer.name} from ${currentFarmer.location}`;
}

function readImageAsBase64(file) {
  return new Promise(resolve => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(reader.result);
    };

    reader.readAsDataURL(file);
  });
}

farmerLoginForm.addEventListener("submit", event => {
  event.preventDefault();

  const farmer = {
    name: document.getElementById("farmerName").value.trim(),
    phone: document.getElementById("farmerPhone").value.trim(),
    location: document.getElementById("farmerLocation").value
  };

  if (!farmer.name || !farmer.phone || !farmer.location) {
    showToast("Please fill all farmer details");
    return;
  }

  currentFarmer = {
    id: farmer.phone,
    ...farmer
  };

  localStorage.setItem("farmdirect_current_farmer", JSON.stringify(currentFarmer));

  socket.emit("farmer:login", farmer);

  updateFarmerStatus();
  showToast("Farmer logged in successfully");
});

cropForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentFarmer) {
    showToast("Login as farmer first");
    return;
  }

  const imageFile = document.getElementById("cropImage").files[0];

  if (!imageFile) {
    showToast("Please upload crop image");
    return;
  }

  const imageBase64 = await readImageAsBase64(imageFile);

  const crop = {
    farmerId: currentFarmer.id,
    farmerName: currentFarmer.name,
    farmerLocation: currentFarmer.location,
    name: document.getElementById("cropName").value.trim(),
    category: document.getElementById("cropCategory").value,
    price: document.getElementById("cropPrice").value,
    unit: document.getElementById("cropUnit").value,
    quantity: document.getElementById("cropQuantity").value,
    image: imageBase64,
    description: document.getElementById("cropDescription").value.trim()
  };

  socket.emit("crop:add", crop);

  cropForm.reset();
  showToast("Crop listed successfully");
});

function renderMyCrops() {
  if (!currentFarmer) {
    myCropsGrid.innerHTML = `<div class="empty">Login to view your crops.</div>`;
    return;
  }

  const myCrops = allCrops.filter(crop => crop.farmerId === currentFarmer.id);

  document.getElementById("farmerCropCount").textContent = myCrops.length;

  if (!myCrops.length) {
    myCropsGrid.innerHTML = `<div class="empty">No crops listed yet.</div>`;
    return;
  }

  myCropsGrid.innerHTML = myCrops.map(crop => `
    <div class="crop-card">
      <img src="${crop.image}" class="crop-img" alt="${crop.name}">
      <div class="crop-body">
        <span class="category">${crop.category}</span>
        <h3>${crop.name}</h3>
        <div class="price">₹${crop.price}/${crop.unit}</div>
        <p class="meta">📍 ${crop.farmerLocation}</p>
        <p class="meta">📦 Available: ${crop.quantity} ${crop.unit}</p>
        <p class="meta">${crop.description}</p>
      </div>
    </div>
  `).join("");
}

function renderOrders() {
  if (!currentFarmer) {
    ordersList.innerHTML = `<div class="empty">Login to receive orders.</div>`;
    return;
  }

  const myOrders = allOrders.filter(order => order.farmerId === currentFarmer.id);
  const accepted = myOrders.filter(order => order.status === "Accepted");

  document.getElementById("farmerOrderCount").textContent = myOrders.length;
  document.getElementById("farmerAcceptedCount").textContent = accepted.length;

  if (!myOrders.length) {
    ordersList.innerHTML = `<div class="empty">No orders received yet.</div>`;
    return;
  }

  ordersList.innerHTML = myOrders.map(order => `
    <div class="order-card">
      <img src="${order.cropImage}" alt="${order.cropName}">

      <div>
        <h3>${order.cropName}</h3>
        <p class="meta">Customer: ${order.customerName}</p>
        <p class="meta">Phone: ${order.customerPhone}</p>
        <p class="meta">Address: ${order.customerAddress}</p>
        <p class="meta">Quantity: ${order.quantity}</p>
        <p class="meta">Total: ₹${order.total}</p>
        <p class="meta">Placed: ${order.placedAt}</p>
        <span class="status ${order.status}">${order.status}</span>
      </div>

      <div class="card-actions">
        ${
          order.status === "Pending"
            ? `
              <button class="small-btn accept" onclick="acceptOrder('${order.id}')">Accept</button>
              <button class="small-btn reject" onclick="rejectOrder('${order.id}')">Reject</button>
            `
            : ""
        }
      </div>
    </div>
  `).join("");
}

function acceptOrder(orderId) {
  socket.emit("order:decision", {
    orderId,
    status: "Accepted"
  });

  showToast("Order accepted");
}

function rejectOrder(orderId) {
  socket.emit("order:decision", {
    orderId,
    status: "Rejected"
  });

  showToast("Order rejected");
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

farmerChatForm.addEventListener("submit", event => {
  event.preventDefault();

  if (!currentFarmer) {
    showToast("Login before chatting");
    return;
  }

  const input = document.getElementById("farmerChatInput");

  socket.emit("chat:send", {
    sender: currentFarmer.name,
    role: "farmer",
    text: input.value.trim()
  });

  input.value = "";
});

socket.on("farmer:logged", farmer => {
  currentFarmer = {
    id: farmer.id,
    name: farmer.name,
    phone: farmer.phone,
    location: farmer.location
  };

  localStorage.setItem("farmdirect_current_farmer", JSON.stringify(currentFarmer));

  updateFarmerStatus();
});

socket.on("state:update", state => {
  allCrops = state.crops || [];
  allOrders = state.orders || [];
  allChats = state.chats || [];

  renderMyCrops();
  renderOrders();
  renderChat();
});

updateFarmerStatus();