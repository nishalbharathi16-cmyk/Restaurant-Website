const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
// Serve static client assets directly from root directory
app.use(express.static(__dirname));

// Data Files Config
const DATA_DIR = path.join(__dirname, 'data');
const FILES = {
    orders: path.join(DATA_DIR, 'orders.json'),
    reservations: path.join(DATA_DIR, 'reservations.json'),
    messages: path.join(DATA_DIR, 'messages.json'),
    subscribers: path.join(DATA_DIR, 'subscribers.json')
};

// Check and initialize data directory & files
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

Object.values(FILES).forEach(filePath => {
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify([], null, 2), 'utf8');
    }
});

// Database Reading & Writing Helpers
function readData(filePath) {
    try {
        const content = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(content);
    } catch (err) {
        console.error(`Error reading data from ${filePath}:`, err);
        return [];
    }
}

function writeData(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
        return true;
    } catch (err) {
        console.error(`Error writing data to ${filePath}:`, err);
        return false;
    }
}

/* ==========================================
   API ENDPOINTS
   ========================================== */

// 1. ORDERS API
app.get('/api/orders', (req, res) => {
    const data = readData(FILES.orders);
    res.json(data);
});

app.post('/api/orders', (req, res) => {
    const { name, phone, type, items, subtotal, tax, total, address, table } = req.body;
    
    // Server-side validation
    if (!name || !phone || !items || !items.length || !total) {
        return res.status(400).json({ error: 'Missing required order details' });
    }

    const orders = readData(FILES.orders);
    const newOrder = {
        id: 'ORD-' + Math.floor(100000 + Math.random() * 900000),
        name: name.trim(),
        phone: phone.trim(),
        type: type,
        items: items,
        subtotal: parseFloat(subtotal),
        tax: parseFloat(tax),
        total: parseFloat(total),
        address: type === 'delivery' ? (address || '').trim() : null,
        table: type === 'pickup' ? (table || '').trim() : null,
        status: 'pending',
        timestamp: new Date().toISOString()
    };

    orders.unshift(newOrder); // Add to beginning of array (newest first)
    if (writeData(FILES.orders, orders)) {
        res.status(201).json(newOrder);
    } else {
        res.status(500).json({ error: 'Could not write order data' });
    }
});

app.put('/api/orders/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
        return res.status(400).json({ error: 'Missing status update value' });
    }

    const orders = readData(FILES.orders);
    const index = orders.findIndex(o => o.id === id);

    if (index === -1) {
        return res.status(404).json({ error: 'Order not found' });
    }

    orders[index].status = status;
    if (writeData(FILES.orders, orders)) {
        res.json(orders[index]);
    } else {
        res.status(500).json({ error: 'Could not update order status' });
    }
});


// 2. RESERVATIONS API
app.get('/api/reservations', (req, res) => {
    const data = readData(FILES.reservations);
    res.json(data);
});

app.post('/api/reservations', (req, res) => {
    const { name, email, phone, guests, date, time, seating, requests } = req.body;

    // Server-side validation
    if (!name || !email || !phone || !guests || !date || !time) {
        return res.status(400).json({ error: 'Missing required reservation fields' });
    }

    const reservations = readData(FILES.reservations);
    
    // Quick validation: restrict past dates
    const selectedDate = new Date(date);
    const today = new Date();
    today.setHours(0,0,0,0);
    if (selectedDate < today) {
        return res.status(400).json({ error: 'Reservations must be made for future dates' });
    }

    const newRes = {
        id: 'AT-' + Math.floor(100000 + Math.random() * 900000),
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        guests: parseInt(guests),
        date: date,
        time: time,
        seating: seating || 'No Preference',
        requests: (requests || '').trim(),
        status: 'reserved',
        timestamp: new Date().toISOString()
    };

    reservations.unshift(newRes);
    if (writeData(FILES.reservations, reservations)) {
        res.status(201).json(newRes);
    } else {
        res.status(500).json({ error: 'Could not save reservation' });
    }
});

app.put('/api/reservations/:id', (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
        return res.status(400).json({ error: 'Missing status update value' });
    }

    const reservations = readData(FILES.reservations);
    const index = reservations.findIndex(r => r.id === id);

    if (index === -1) {
        return res.status(404).json({ error: 'Reservation not found' });
    }

    reservations[index].status = status;
    if (writeData(FILES.reservations, reservations)) {
        res.json(reservations[index]);
    } else {
        res.status(500).json({ error: 'Could not update reservation' });
    }
});


// 3. CONTACT MESSAGES API
app.get('/api/contact', (req, res) => {
    const data = readData(FILES.messages);
    res.json(data);
});

app.post('/api/contact', (req, res) => {
    const { name, email, message } = req.body;

    if (!name || !email || !message) {
        return res.status(400).json({ error: 'Missing message parameters' });
    }

    const messages = readData(FILES.messages);
    const newMsg = {
        id: 'MSG-' + Math.floor(100000 + Math.random() * 900000),
        name: name.trim(),
        email: email.trim(),
        message: message.trim(),
        timestamp: new Date().toISOString()
    };

    messages.unshift(newMsg);
    if (writeData(FILES.messages, messages)) {
        res.status(201).json({ success: true, message: 'Message saved' });
    } else {
        res.status(500).json({ error: 'Could not write contact feedback' });
    }
});


// 4. NEWSLETTER API
app.get('/api/subscribers', (req, res) => {
    const data = readData(FILES.subscribers);
    res.json(data);
});

app.post('/api/newsletter', (req, res) => {
    const { email } = req.body;

    if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Valid email address is required' });
    }

    const subscribers = readData(FILES.subscribers);
    const normalizedEmail = email.trim().toLowerCase();

    // Check duplicate
    if (subscribers.includes(normalizedEmail)) {
        return res.status(409).json({ error: 'Email is already subscribed' });
    }

    subscribers.push(normalizedEmail);
    if (writeData(FILES.subscribers, subscribers)) {
        res.status(201).json({ success: true, message: 'Subscribed successfully' });
    } else {
        res.status(500).json({ error: 'Could not save subscriber' });
    }
});


// 5. ANALYTICS / STATS API
app.get('/api/stats', (req, res) => {
    const orders = readData(FILES.orders);
    const reservations = readData(FILES.reservations);
    const subscribers = readData(FILES.subscribers);

    const completedOrders = orders.filter(o => o.status === 'completed');
    const totalRevenue = completedOrders.reduce((sum, o) => sum + o.total, 0);

    const activeReservations = reservations.filter(r => r.status === 'reserved');
    const totalDiners = activeReservations.reduce((sum, r) => sum + r.guests, 0);

    res.json({
        totalRevenue: parseFloat(totalRevenue.toFixed(2)),
        completedOrdersCount: completedOrders.length,
        pendingOrdersCount: orders.filter(o => o.status === 'pending').length,
        activeReservationsCount: activeReservations.length,
        totalSeatedGuests: totalDiners,
        subscribersCount: subscribers.length
    });
});

/* ==========================================
   START SERVER
   ========================================== */
app.listen(PORT, () => {
    console.log(`⚜ Aether & Thyme backend active at http://localhost:${PORT} ⚜`);
});
