requireAuth();
renderSidebar('reports');

async function loadReports() {
  try {
    const { data } = await apiFetch('/reports/summary');

    document.getElementById('reportStats').innerHTML = `
      <div class="stat-card accent-crimson"><div class="stat-label">Total donations</div><div class="stat-value">${data.totalDonations}</div></div>
      <div class="stat-card accent-ink"><div class="stat-label">Units collected</div><div class="stat-value">${data.totalUnitsCollected}</div></div>
      <div class="stat-card accent-amber"><div class="stat-label">Pending requests</div><div class="stat-value">${data.pendingRequests}</div></div>
      <div class="stat-card accent-teal"><div class="stat-label">Approved requests</div><div class="stat-value">${data.approvedRequests}</div></div>
      <div class="stat-card accent-crimson"><div class="stat-label">Rejected requests</div><div class="stat-value">${data.rejectedRequests}</div></div>
    `;

    const maxUnits = Math.max(...data.collectionsByBloodGroup.map(g => g.Units_Collected), 1);
    document.getElementById('collectionsChart').innerHTML = data.collectionsByBloodGroup.map(g => `
      <div class="bar-row">
        <span class="label">${g.Blood_Group}</span>
        <div class="bar-track"><div class="bar-fill" style="width:${(g.Units_Collected / maxUnits) * 100}%"></div></div>
        <span class="val">${g.Units_Collected}</span>
      </div>
    `).join('');

    document.getElementById('topDonorsBody').innerHTML = data.topDonors.length ? data.topDonors.map(d => `
      <tr>
        <td>${escapeHtml(d.Name)}</td>
        <td>${bloodGroupBadge(d.Blood_Group)}</td>
        <td class="mono">${d.Total_Donations}</td>
        <td class="mono">${d.Total_Units}</td>
      </tr>
    `).join('') : `<tr><td colspan="4" style="text-align:center;color:var(--ink-soft);">No data yet.</td></tr>`;

    document.getElementById('monthlyBody').innerHTML = data.monthlyDonations.length ? data.monthlyDonations.map(m => `
      <tr><td>${m.Month}</td><td class="mono">${m.Total_Donations}</td><td class="mono">${m.Total_Units}</td></tr>
    `).join('') : `<tr><td colspan="3" style="text-align:center;color:var(--ink-soft);">No data yet.</td></tr>`;

    document.getElementById('avgAgeBody').innerHTML = data.avgAgeByGroup.map(a => `
      <tr><td>${bloodGroupBadge(a.Blood_Group)}</td><td class="mono">${a.Avg_Age}</td><td class="mono">${a.Donor_Count}</td></tr>
    `).join('');

  } catch (err) {
    showToast(err.message, 'error');
  }
}

loadReports();
