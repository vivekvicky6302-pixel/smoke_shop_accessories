const SHEET_URL = "https://script.google.com/macros/s/AKfycbyvb6PKaH9d891HRWAOeUH9DxgUVIPVojprW0YH928bxKIPT_7zZKQweEksHzbCsWUJzA/exec";
let products = [];
let customPriceList = [];
let cart = [];
let currentAuthType = 'retail';

document.addEventListener('DOMContentLoaded', () => {
    if(localStorage.getItem('age_ok') === 'y') showSite();
    document.getElementById('yesbutton').onclick = () => { localStorage.setItem('age_ok', 'y'); showSite(); };

    // Header Scroll Effect
    let lastS = 0;
    window.addEventListener('scroll', () => {
        let curr = window.pageYOffset;
        let h = document.getElementById('mainHeader');
        if (curr > lastS && curr > 80) h.classList.add('nav-hidden');
        else h.classList.remove('nav-hidden');
        lastS = curr;
    });

    document.getElementById('cartToggle').onclick = () => document.getElementById('cartPanel').classList.add('active');
    document.getElementById('closeCart').onclick = () => document.getElementById('cartPanel').classList.remove('active');
    document.getElementById('searchinput').oninput = renderProducts;
});

async function showSite() {
    document.getElementById('agegate').style.display = 'none';
    document.getElementById('mainsite').style.display = 'block';
    await loadData();
}

async function loadData() {
    try {
        const res = await fetch(SHEET_URL);
        const data = await res.json();
        products = data.products;
        customPriceList = data.customPrices;
        renderProducts();
    } catch (err) { console.error("Error loading sheet data:", err); }
}

// --- AUTH & REGISTRATION ---
function openAuthModal(type) {
    currentAuthType = type;
    document.getElementById('authModal').style.display = 'flex';
    document.getElementById('modalTitle').textContent = type.toUpperCase() + " LOGIN";
    document.getElementById('wholesaleFields').style.display = (type === 'wholesale') ? 'block' : 'none';
    toggleAuthMode('login');
}
function closeAuthModal() { document.getElementById('authModal').style.display = 'none'; }
function toggleAuthMode(mode) {
    document.getElementById('loginSection').style.display = (mode === 'login') ? 'block' : 'none';
    document.getElementById('regSection').style.display = (mode === 'reg') ? 'block' : 'none';
}

function handleLogin() {
    const email = document.getElementById('authEmail').value.toLowerCase();
    if(email) {
        localStorage.setItem('userEmail', email);
        if (currentAuthType === 'wholesale') localStorage.setItem('ws', 'y');
        location.reload(); 
    }
}

async function handleRegister() {
    const name = document.getElementById('regName').value;
    const email = document.getElementById('regEmail').value.toLowerCase();
    const phone = document.getElementById('regPhone').value;
    const taxId = document.getElementById('regTaxId').value;

    if (!name || !email) return alert("Name and Email required");

    const regData = {
        action: 'register',
        name: name,
        email: email,
        phone: phone,
        taxId: taxId || "N/A",
        type: currentAuthType
    };

    try {
        await fetch(SHEET_URL, { method: 'POST', body: JSON.stringify(regData) });
        alert("Registration submitted successfully!");
        closeAuthModal();
    } catch (err) { alert("Registration failed."); }
}

// --- PRODUCT RENDERING ---
function renderProducts() {
    const grid = document.getElementById('productlist');
    const isWS = localStorage.getItem('ws') === 'y';
    const userEmail = (localStorage.getItem('userEmail') || "").toLowerCase();
    const query = document.getElementById('searchinput').value.toLowerCase();
    const placeholder = "https://via.placeholder.com/400x400/000/00ff88?text=IMAGE+PENDING";

    grid.innerHTML = products
        .filter(p => p.name.toLowerCase().includes(query))
        .map((p, index) => {
            const override = customPriceList.find(c => c.email === userEmail && c.itemName === p.name);
            let displayPrice = isWS ? p.wholesale : p.price;
            if (override) displayPrice = override.price;

            const finalImg = (p.image && p.image.length > 5) ? p.image : placeholder;

            return `
                <div class="product-card">
                    <img src="${finalImg}" class="p-image" onerror="this.src='${placeholder}'">
                    <div class="p-info">
                        <h3 class="p-name">${p.name}</h3>
                        <div class="p-price" style="${override ? 'color:#00ff88; font-weight:900;' : ''}">
                            $${Number(displayPrice).toFixed(2)} ${override ? '<small>(VIP)</small>' : ''}
                        </div>
                        <div style="display:flex; gap:5px; margin-bottom:10px;">
                            <button class="btn-glow" onclick="adjustQty('qty-${index}', -1)">-</button>
                            <input type="number" id="qty-${index}" value="1" min="1" 
                                style="width:100%; text-align:center; background:#000; color:#fff; border:1px solid #444; border-radius:4px;">
                            <button class="btn-glow" onclick="adjustQty('qty-${index}', 1)">+</button>
                        </div>
                        <button class="btn-glow" style="width:100%; border-color:var(--neon);" 
                            onclick="addToCart('${p.name.replace(/'/g, "\\'")}', ${displayPrice}, 'qty-${index}')">ADD TO CART</button>
                    </div>
                </div>`;
        }).join('');
}

function adjustQty(id, delta) {
    const input = document.getElementById(id);
    let val = parseInt(input.value) + delta;
    if (val < 1) val = 1;
    input.value = val;
}

// --- CART LOGIC ---
function addToCart(name, price, inputId) {
    const qtyInput = document.getElementById(inputId);
    const qtyToAdd = parseInt(qtyInput.value);
    
    const existing = cart.find(item => item.name === name);
    
    if(existing) {
        existing.qty += qtyToAdd;
    } else {
        cart.push({ name: name, price: price, qty: qtyToAdd });
    }
    
    updateCartUI();
    qtyInput.value = 1;
    const t = document.getElementById('toast');
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2000);
}

function updateCartUI() {
    document.getElementById('cartnum').textContent = cart.reduce((s, i) => s + i.qty, 0);
    document.getElementById('cartTotal').textContent = cart.reduce((s, i) => s + (i.price * i.qty), 0).toFixed(2);
    renderCartItems();
}

function renderCartItems() {
    const container = document.getElementById('cartItems');
    if (cart.length === 0) {
        container.innerHTML = '<p style="text-align:center; color:#888; margin-top:20px;">Your cart is empty</p>';
        return;
    }
    container.innerHTML = cart.map((item, idx) => `
        <div style="border-bottom: 1px solid #333; padding: 15px 0; display: flex; flex-direction: column; gap: 8px;">
            <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                <span style="font-weight:700; font-size:0.9rem; flex:1; color:#000;">${item.name}</span>
                <button onclick="removeFromCart(${idx})" style="background:none; border:none; color:#ff4d4d; cursor:pointer;">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="color: #000; font-size:0.85rem;">$${item.price.toFixed(2)}</span>
                <div style="display:flex; align-items:center; gap:8px;">
                    <button class="btn-glow" style="padding:2px 8px; font-size:0.6rem;" onclick="changeCartQty(${idx}, -1)">-</button>
                    <span style="font-weight:800; min-width:20px; text-align:center; color:#000;">${item.qty}</span>
                    <button class="btn-glow" style="padding:2px 8px; font-size:0.6rem;" onclick="changeCartQty(${idx}, 1)">+</button>
                </div>
            </div>
        </div>
    `).join('');
}

function changeCartQty(idx, delta) {
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    updateCartUI();
}

function removeFromCart(idx) {
    cart.splice(idx, 1);
    updateCartUI();
}

async function handleCheckout() {
    const userEmail = localStorage.getItem('userEmail');
    if (!userEmail) return alert("Please login to checkout");
    if (cart.length === 0) return alert("Cart is empty");

    const orderData = {
        action: 'checkout',
        customerName: userEmail.split('@')[0],
        email: userEmail,
        total: document.getElementById('cartTotal').textContent,
        cart: cart
    };

    try {
        await fetch(SHEET_URL, { method: 'POST', body: JSON.stringify(orderData) });
        alert("Order sent to wholesale dashboard!");
        cart = [];
        updateCartUI();
        document.getElementById('cartPanel').classList.remove('active');
    } catch (err) { alert("Checkout error."); }
}

function openmap() { window.open('https://www.google.com/maps/place/Smoke+Shop+Accessories/@32.8826722,-96.8872952,17z/data=!4m14!1m7!3m6!1s0x864e9d7b6a0b3001:0x2746711eb1c09b57!2s11029+Harry+Hines+Blvd+b105,+Dallas,+TX+75229!3b1!8m2!3d32.8826722!4d-96.8872952!3m5!1s0x864e9d7b7c78148f:0xc342aab227a0ada4!8m2!3d32.8827608!4d-96.8868857!16s%2Fg%2F1tyyxj9g?entry=ttu&g_ep=EgoyMDI2MDExMy4wIKXMDSoKLDEwMDc5MjA3M0gBUAM%3D'); }