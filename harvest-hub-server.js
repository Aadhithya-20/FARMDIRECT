const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "customer-market.html"));
});

let farmers = [];
let crops = [];
let orders = [];
let chats = [];

function emitFullState() {
  io.emit("state:update", {
    farmers,
    crops,
    orders,
    chats
  });
}

io.on("connection", socket => {
  console.log("Client connected:", socket.id);

  socket.emit("state:update", {
    farmers,
    crops,
    orders,
    chats
  });

  socket.on("farmer:login", data => {
    const farmer = {
      id: data.phone,
      name: data.name,
      phone: data.phone,
      location: data.location,
      joinedAt: new Date().toLocaleString()
    };

    const exists = farmers.find(f => f.id === farmer.id);

    if (!exists) {
      farmers.push(farmer);
    } else {
      exists.name = farmer.name;
      exists.location = farmer.location;
    }

    socket.emit("farmer:logged", farmer);
    emitFullState();
  });

  socket.on("crop:add", crop => {
    const newCrop = {
      id: "crop_" + Date.now(),
      farmerId: crop.farmerId,
      farmerName: crop.farmerName,
      farmerLocation: crop.farmerLocation,
      name: crop.name,
      category: crop.category,
      price: Number(crop.price),
      unit: crop.unit,
      quantity: Number(crop.quantity),
      image: crop.image,
      description: crop.description,
      createdAt: new Date().toLocaleString()
    };

    crops.unshift(newCrop);
    emitFullState();
  });

  socket.on("order:place", order => {
    const crop = crops.find(c => c.id === order.cropId);

    if (!crop) return;

    const newOrder = {
      id: "order_" + Date.now(),
      cropId: crop.id,
      cropName: crop.name,
      cropImage: crop.image,
      farmerId: crop.farmerId,
      farmerName: crop.farmerName,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerAddress: order.customerAddress,
      quantity: Number(order.quantity),
      total: Number(order.quantity) * Number(crop.price),
      status: "Pending",
      placedAt: new Date().toLocaleString()
    };

    orders.unshift(newOrder);
    emitFullState();
  });

  socket.on("order:decision", data => {
    const order = orders.find(o => o.id === data.orderId);

    if (!order) return;

    order.status = data.status;
    order.updatedAt = new Date().toLocaleString();

    if (data.status === "Accepted") {
      const crop = crops.find(c => c.id === order.cropId);
      if (crop) {
        crop.quantity = Math.max(0, crop.quantity - order.quantity);
      }
    }

    emitFullState();
  });

  socket.on("chat:send", msg => {
    const newMsg = {
      id: "msg_" + Date.now(),
      sender: msg.sender,
      role: msg.role,
      text: msg.text,
      time: new Date().toLocaleTimeString()
    };

    chats.push(newMsg);

    if (chats.length > 100) {
      chats = chats.slice(chats.length - 100);
    }

    emitFullState();
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`FarmDirect running at http://localhost:${PORT}`);
  console.log(`Farmer site:   http://localhost:${PORT}/farmer-portal.html`);
  console.log(`Customer site: http://localhost:${PORT}/customer-market.html`);
});
