const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const config = require("config");

const app = express();
const PORT = config.get("port") || 5001;
const mongoURI = config.get("mongoURI");

const connectDB = async () => {
  try {
    await mongoose.connect(mongoURI);
    console.log("Order processing DB connected.");
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
};

connectDB();

app.use(cors());
app.use(express.json());

app.use("/api", require("./routes/routes"));
app.get("/", (_req, res) => res.json({ msg: "Order processing service is running." }));
app.use((_req, res) => res.status(404).json({ msg: "Route not found." }));

app.listen(PORT, () => {
  console.log(`Order processing service listening on port ${PORT}`);
});
