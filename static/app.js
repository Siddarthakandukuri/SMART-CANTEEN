
"use strict";

const $ = (id) => document.getElementById(id);

let items = [];

// Currency formatting
function money(n) {
    return "₹" + Number(n || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });
}

// Notification
function toast(message) {
    const t = $("toast");

    if (!t) return;

    t.textContent = message;
    t.classList.add("show");

    setTimeout(() => {
        t.classList.remove("show");
    }, 2500);
}

// API connection
async function api(url, options = {}) {
    const response = await fetch(url, {
        headers: {
            "Content-Type": "application/json"
        },
        ...options
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || data.message || "Request failed");
    }

    return data;
}

// Dashboard refresh
async function refresh() {
    try {
        const data = await api("/api/dashboard");

        items = data.items || [];

        $("revenue").textContent = money(data.revenue);
        $("sold").textContent = data.sold || 0;
        $("count").textContent = items.length;
        $("low").textContent = data.low_stock || 0;

        // Sales dropdown
        $("saleitem").innerHTML = items.map(item =>
            '<option value="' + item.id + '">' +
            item.name + ' · ' + money(item.price) +
            '</option>'
        ).join("");

        // Inventory
        $("items").innerHTML = items.map(item =>
            '<div class="row">' +
                '<span>' +
                    '<b>' + item.name + '</b>' +
                    '<small>' + money(item.price) + ' / ' + item.unit + '</small>' +
                '</span>' +
                '<span class="' + (item.stock < 20 ? 'low' : '') + '">' +
                    '<b>' + item.stock + ' ' + item.unit + '</b>' +
                '</span>' +
                '<input id="add' + item.id + '" type="number" min="1" value="10">' +
                '<button onclick="addStock(' + item.id + ')">Add</button>' +
            '</div>'
        ).join("");

        // Recent sales
        $("recent").innerHTML = data.sales && data.sales.length
            ? data.sales.map(sale =>
                '<div class="row">' +
                    '<span>' +
                        '<b>' + sale.item + '</b>' +
                        '<small>' + sale.date + '</small>' +
                    '</span>' +
                    '<span>' + sale.quantity + ' × ' + money(sale.price) + '</span>' +
                '</div>'
            ).join("")
            : '<p>No sales recorded yet.</p>';

    } catch (error) {
        console.error("Dashboard error:", error);
        toast(error.message);
    }
}

// Demand prediction
async function predict() {
    const box = $("results");

    box.className = "results";
    box.innerHTML = "<p>Calculating demand...</p>";

    try {
        const data = await api("/api/predict", {
            method: "POST",
            body: JSON.stringify({
                students: $("students").value,
                rainy: $("rainy").value,
                event: $("event").value
            })
        });

        if (!data.predictions || !data.predictions.length) {
            box.textContent = "No prediction results returned.";
            return;
        }

        box.innerHTML = data.predictions.map(p =>
            '<article class="result">' +
                '<b>' + p.name + '</b>' +
                '<strong>' + p.predicted + '</strong>' +
                '<small>Estimated demand</small>' +
                '<small>' +
                    (p.to_prepare > 0
                        ? 'Prepare ' + p.to_prepare + ' more'
                        : 'Available stock covers estimated demand') +
                '</small>' +
                '<small>Current stock: ' + p.stock + '</small>' +
                '<small>Estimated revenue: ' +
                    money(p.estimated_revenue) +
                '</small>' +
            '</article>'
        ).join("");

        toast("Demand calculated successfully");

    } catch (error) {
        console.error("Prediction error:", error);
        box.className = "results muted";
        box.textContent = error.message;
    }
}

// Record sale
async function sale() {
    try {
        const itemId = $("saleitem").value;
        const quantity = $("qty").value;

        if (!itemId) {
            toast("Please select a food item.");
            return;
        }

        if (!quantity || Number(quantity) < 1) {
            toast("Enter a valid quantity.");
            return;
        }

        const data = await api("/api/sales", {
            method: "POST",
            body: JSON.stringify({
                item_id: itemId,
                quantity: quantity
            })
        });

        $("message").textContent = data.message;

        toast(data.message || "Sale recorded successfully");

        await refresh();

    } catch (error) {
        console.error("Sales error:", error);
        $("message").textContent = error.message;
        toast(error.message);
    }
}

// Add inventory stock
async function addStock(id) {
    try {
        const quantity = $("add" + id).value;

        if (!quantity || Number(quantity) < 1) {
            toast("Enter a valid stock quantity.");
            return;
        }

        const data = await api("/api/stock", {
            method: "POST",
            body: JSON.stringify({
                item_id: id,
                added: quantity
            })
        });

        toast(data.message || "Stock updated successfully");

        await refresh();

    } catch (error) {
        console.error("Stock error:", error);
        toast(error.message);
    }
}

// Make functions accessible to HTML onclick buttons
window.predict = predict;
window.refresh = refresh;
window.sale = sale;
window.addStock = addStock;

// Initialize website
document.addEventListener("DOMContentLoaded", function () {
    const today = $("today");

    if (today) {
        today.textContent = new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }

    console.log("Smart Canteen JavaScript loaded successfully.");

    refresh();
    predict();
});
