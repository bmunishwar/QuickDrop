const express = require('express');
const mongoose = require('mongoose');
const config = require('config');
const cors = require('cors');

const app = express();

const db = config.get('mongoURI');

const connectDB = async () => {
  try {
    await mongoose.connect(db);
    console.log('MongoDB Connected...');
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
};

connectDB();

app.use(express.json());
app.use(cors());
app.use("/api/auth", require("./routes/auth"));
app.use("/api/orders", require("./routes/order"));
app.use("/api/recommendations", require("./routes/recommendations"));
app.get("/", (_req, res) => res.json({ msg: "Application server is running." }));
app.use((_req, res) => res.status(404).json({ msg: "Route not found." }));

const PORT = config.get('port') || 5000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
