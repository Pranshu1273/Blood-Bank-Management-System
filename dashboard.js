requireAuth();
renderSidebar('dashboard');

async function loadDashboard() {
  try {
    const { data } = await apiFetch('/dashboard/stats');

    document.getElementById('statGrid').innerHTML = `
      <div class="stat-card accent-crimson">
        <div class="stat-label">Total donors</div>
        <div class="stat-value">${data.totalDonors}</div>
      </div>
      <div class="stat-card accent-ink">
        <div class="stat-label">Hospitals</div>
        <div class="stat-value">${data.totalHospitals}</div>
      </div>
      <div class="stat-card accent-amber">
        <div class="stat-label">Pending requests</div>
        <div class="stat-value">${data.pendingRequests}</div>
      </div>
      <div class="stat-card accent-teal">
        <div class="stat-label">Total donations</div>
        <div class="stat-value">${data.totalDonations}</div>
      </div>
      <div class="stat-card accent-crimson">
        <div class="stat-label">Units in stock</div>
        <div class="stat-value">${data.totalStockUnits}</div>
      </div>
    `;

    document.getElementById('stockList').innerHTML = data.stockByGroup.map(s => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);">
        ${bloodGroupBadge(s.Blood_Group)}
        <span class="mono" style="font-weight:600;">${s.Units_Available} units</span>
        <span class="badge ${s.Stock_Level === 'Low' ? 'rejected' : 'approved'}">${s.Stock_Level}</span>
      </div>
    `).join('');

    document.getElementById('recentRequests').innerHTML = data.recentRequests.length ? data.recentRequests.map(r => `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--border);gap:8px;">
        <div style="min-width:0;">
          <div style="font-weight:600;font-size:13.5px; white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px;">${escapeHtml(r.Hospital_Name)}</div>
          <div style="font-size:12px;color:var(--ink-soft);">${bloodGroupBadge(r.Blood_Group)} · ${r.Units_Required} units</div>
        </div>
        ${statusBadge(r.Request_Status)}
      </div>
    `).join('') : `<p style="color:var(--ink-soft);font-size:13.5px;">No requests yet.</p>`;

    document.getElementById('recentDonationsBody').innerHTML = data.recentDonations.length ? data.recentDonations.map(d => `
      <tr>
        <td>${escapeHtml(d.Donor_Name)}</td>
        <td>${bloodGroupBadge(d.Blood_Group)}</td>
        <td class="mono">${d.Units_Donated}</td>
        <td>${formatDate(d.Donation_Date)}</td>
      </tr>
    `).join('') : `<tr><td colspan="4" style="text-align:center;color:var(--ink-soft);">No donations yet.</td></tr>`;

  } catch (err) {
    showToast(err.message, 'error');
  }
}

loadDashboard();
