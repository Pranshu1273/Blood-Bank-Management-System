requireAuth();
renderSidebar('stock');

async function loadStock() {
  try {
    const { data } = await apiFetch('/stock');
    document.getElementById('stockGrid').innerHTML = data.map(s => `
      <div class="stat-card ${s.Stock_Level === 'Low' ? 'accent-crimson' : 'accent-teal'}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;">
          <div>
            <div class="stat-label">Blood group</div>
            ${bloodGroupBadge(s.Blood_Group)}
          </div>
          <span class="badge ${s.Stock_Level === 'Low' ? 'rejected' : 'approved'}">${s.Stock_Level}</span>
        </div>
        <div class="stat-value" style="margin-top:14px;">${s.Units_Available}<span style="font-size:13px;color:var(--ink-soft);font-weight:500;"> units</span></div>
        <button class="btn btn-secondary btn-sm" style="margin-top:12px;" onclick="openStockModal('${s.Blood_Group}', ${s.Units_Available})">Adjust</button>
      </div>
    `).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openStockModal(group, units) {
  document.getElementById('stockModalTitle').textContent = `Adjust stock — ${group}`;
  document.getElementById('stockGroup').value = group;
  document.getElementById('stockUnits').value = units;
  document.getElementById('stockModal').classList.add('open');
}

function closeStockModal() {
  document.getElementById('stockModal').classList.remove('open');
}

document.getElementById('stockForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const group = document.getElementById('stockGroup').value;
  const units = Number(document.getElementById('stockUnits').value);
  try {
    await apiFetch(`/stock/${encodeURIComponent(group)}`, { method: 'PUT', body: JSON.stringify({ unitsAvailable: units }) });
    showToast('Stock updated.', 'success');
    closeStockModal();
    loadStock();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

loadStock();
