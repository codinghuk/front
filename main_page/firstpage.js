const currentUser = JSON.parse(localStorage.getItem('currentUser'));
const authButtons = document.getElementById('authButtons');

if (currentUser && currentUser.profileUrl) {
    authButtons.innerHTML = `
        <a href="${currentUser.profileUrl}" class="btn1">
            <i class="bx bx-user"></i> Профиль (${currentUser.name})
        </a>
    `;
}

const catalogSection = document.getElementById('catalogSection');
const ordersSection = document.getElementById('ordersSection');
const tabCatalog = document.getElementById('tabCatalog');
const tabOrders = document.getElementById('tabOrders');
const cardsGrid = document.getElementById('cardsGrid');
const ordersList = document.getElementById('ordersList');

const searchForm = document.getElementById('searchForm');
const searchInput = document.getElementById('searchInput');
const clearBtn = document.getElementById('clearSearch');
const noResults = document.getElementById('noResults');

const itemModal = document.getElementById('itemModal');
const rentBox = document.getElementById('rentBox');
const dateFrom = document.getElementById('dateFrom');
const dateTo = document.getElementById('dateTo');
const rentBtn = document.getElementById('rentBtn');
const errorBox = document.getElementById('errorBox');
const errorText = document.getElementById('errorText');

let activeItemId = null;

tabCatalog.addEventListener('click', () => {
    tabCatalog.classList.add('active');
    tabOrders.classList.remove('active');
    catalogSection.style.display = 'block';
    ordersSection.style.display = 'none';
});

tabOrders.addEventListener('click', () => {
    tabOrders.classList.add('active');
    tabCatalog.classList.remove('active');
    catalogSection.style.display = 'none';
    ordersSection.style.display = 'block';
    loadOrders();
});

function renderCards(items) {
    cardsGrid.innerHTML = '';
    items.forEach(item => {
        const card = document.createElement('div');
        card.className = 'card';
        const imgTag = item.image ? `<img src="${item.image}" alt="${item.title}">` : '';
        card.innerHTML = `
            <div class="card-image">${imgTag}</div>
            <h3>${item.title}</h3>
            <span class="price">${item.price} ₽</span>
        `;
        card.addEventListener('click', () => openItemModal(item.id));
        cardsGrid.appendChild(card);
    });
    filterCards();
}

async function loadItems() {
    try {
        const res = await fetch('/api/items');
        if (!res.ok) throw new Error();
        const items = await res.json();
        renderCards(items);
    } catch (e) {
        cardsGrid.innerHTML = '';
        noResults.style.display = 'flex';
    }
}

async function openItemModal(itemId) {
    activeItemId = itemId;
    hideError();

    try {
        const res = await fetch(`/api/items/${itemId}`);
        if (!res.ok) throw new Error();
        const item = await res.json();

        document.getElementById('modalTitle').textContent = item.title;
        document.getElementById('modalPrice').textContent = `${item.price} ₽`;
        document.getElementById('modalDesc').textContent = item.description || '';

        if (item.isOwner) {
            rentBox.style.display = 'none';
        } else {
            rentBox.style.display = 'block';
            if (item.hasPendingRequest) {
                dateFrom.value = item.bookedFrom || '';
                dateTo.value = item.bookedTo || '';
                setSentButtonState(true);
            } else {
                dateFrom.value = '';
                dateTo.value = '';
                setSentButtonState(false);
            }
        }

        itemModal.classList.add('open');
    } catch (e) {
        console.error(e);
    }
}

document.getElementById('closeModalBtn').addEventListener('click', () => {
    itemModal.classList.remove('open');
});

function setSentButtonState(isSent) {
    if (isSent) {
        rentBtn.textContent = 'Заявка отправлена';
        rentBtn.classList.add('sent');
        rentBtn.disabled = true;
        dateFrom.disabled = true;
        dateTo.disabled = true;
    } else {
        rentBtn.textContent = 'Арендовать товар';
        rentBtn.classList.remove('sent');
        rentBtn.disabled = false;
        dateFrom.disabled = false;
        dateTo.disabled = false;
    }
}

function showError(msg) {
    errorText.textContent = msg;
    errorBox.classList.add('show');
    document.querySelectorAll('.date-field').forEach(el => el.classList.add('error'));
}

function hideError() {
    errorBox.classList.remove('show');
    document.querySelectorAll('.date-field').forEach(el => el.classList.remove('error'));
}

[dateFrom, dateTo].forEach(input => input.addEventListener('change', hideError));

rentBtn.addEventListener('click', async () => {
    hideError();

    if (!dateFrom.value || !dateTo.value) {
        showError('Укажите обе даты аренды!');
        return;
    }
    if (new Date(dateTo.value) <= new Date(dateFrom.value)) {
        showError('Дата окончания должна быть позже даты начала!');
        return;
    }

    try {
        const res = await fetch(`/api/items/${activeItemId}/rent`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                dateFrom: dateFrom.value,
                dateTo: dateTo.value
            })
        });

        if (res.ok) {
            setSentButtonState(true);
        } else {
            const err = await res.json().catch(() => ({}));
            showError(err.message || 'Даты недоступны');
        }
    } catch (e) {
        showError('Ошибка соединения с сервером');
    }
});

async function loadOrders() {
    const statusMap = {
        pending: { text: 'Ожидает решения', cls: 'status-pending' },
        confirmed: { text: 'Сделка подтверждена', cls: 'status-confirmed' },
        rejected: { text: 'Сделка отклонена', cls: 'status-rejected' }
    };

    try {
        const res = await fetch('/api/orders');
        if (!res.ok) throw new Error();
        const orders = await res.json();

        ordersList.innerHTML = '';
        if (!orders.length) {
            ordersList.innerHTML = '<p>У вас пока нет заказов.</p>';
            return;
        }

        orders.forEach(order => {
            const card = document.createElement('div');
            card.className = 'order-card';

            let rightHTML = '';
            if (order.role === 'owner' && order.status === 'pending') {
                rightHTML = `
                    <div class="order-actions" id="actions-${order.id}">
                        <button class="btn-confirm" onclick="decideOrder(${order.id}, 'confirmed')">Подтвердить</button>
                        <button class="btn-reject" onclick="decideOrder(${order.id}, 'rejected')">Отклонить</button>
                    </div>
                `;
            } else {
                const st = statusMap[order.status] || statusMap.pending;
                rightHTML = `<span class="status-badge ${st.cls}">${st.text}</span>`;
            }

            card.innerHTML = `
                <div>
                    <h3>${order.itemTitle}</h3>
                    <p style="color:#555; font-size:14px;">Даты: ${order.dateFrom} — ${order.dateTo}</p>
                </div>
                <div>${rightHTML}</div>
            `;
            ordersList.appendChild(card);
        });
    } catch (e) {
        ordersList.innerHTML = '<p>Не удалось загрузить заказы.</p>';
    }
}

async function decideOrder(orderId, decision) {
    try {
        const res = await fetch(`/api/orders/${orderId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: decision })
        });

        if (res.ok) {
            const text = decision === 'confirmed' ? 'Сделка подтверждена' : 'Сделка отклонена';
            const cls = decision === 'confirmed' ? 'status-confirmed' : 'status-rejected';
            document.getElementById(`actions-${orderId}`).outerHTML =
                `<span class="status-badge ${cls}">${text}</span>`;
        }
    } catch (e) {
        alert('Не удалось обновить статус сделки');
    }
}

searchForm.addEventListener('submit', (e) => e.preventDefault());

function filterCards() {
    const query = searchInput.value.toLowerCase().trim();
    const cards = document.querySelectorAll('.card');
    let found = 0;

    clearBtn.classList.toggle('visible', query.length > 0);

    cards.forEach(card => {
        const text = card.textContent.toLowerCase();
        if (text.includes(query)) {
            card.style.display = '';
            found++;
        } else {
            card.style.display = 'none';
        }
    });

    noResults.style.display = found === 0 ? 'flex' : 'none';
}

searchInput.addEventListener('input', filterCards);

clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    filterCards();
    searchInput.focus();
});

loadItems();
