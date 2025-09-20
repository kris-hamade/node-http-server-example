const http = require("http");
require('dotenv').config();
const { handleRequest } = require('./src/api/routes');

const PORT = process.env.PORT;

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});
