// Add your functions for database connection and configuring middleware, defining API endpoints, and starting the server.

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
const PORT = config.port; 
const MONGODB_URI_PICKER = config.mongoDBuri; 

app.use(cors());
app.use(express.json());

app.listen(PORT, () => {
  console.log(`Picker service listening on port ${PORT}`);
});