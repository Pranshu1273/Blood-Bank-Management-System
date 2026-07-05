requireAuth();
renderSidebar('requests');

async function loadRequests() {
  try {
    const status = document.getElementById('filterStatus').value;
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    const { data } = await apiFetch(`/requests?${params.toString()}`);
    renderRequestTable(data);
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function renderRequestTable(requests) {
  const tbody = document.getElementById('requestTableBody');
  if (requests.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:var(--ink-soft);padding:30px;">No requests found.</td></tr>`;
    return;
  }
  tbody.innerHTML = requests.map(r => `
    <tr>
      <td class="mono">#${r.Request_ID}</td>
      <td>${escapeHtml(r.Hospital_Name)}</td>
      <td>${bloodGroupBadge(r.Blood_Group)}</td>
      <td class="mono">${r.Units_Required}</td>
      <td>${formatDate(r.Request_Date)}</td>
      <td>${statusBadge(r.Request_Status)}</td>
      <td class="actions-cell">
        ${r.Request_Status === 'Pending' ? `
          <button class="btn btn-teal btn-sm" onclick="decideRequest(${r.Request_ID}, 'Approved')">Approve</button>
          <button class="btn btn-danger btn-sm" onclick="decideRequest(${r.Request_ID}, 'Rejected')">Reject</button>
        ` : `<span style="color:var(--ink-soft);font-size:12.5px;">${r.Processed_At ? formatDate(r.Processed_At) : '—'}</span>`}
      </td>
    </tr>
  `).join('');
}

document.getElementById('filterStatus').addEventListener('change', loadRequests);

async function decideRequest(id, decision) {
  if (!confirm(`${decision === 'Approved' ? 'Approve' : 'Reject'} this request?`)) return;
  try {
    const res = await apiFetch(`/requests/${id}/decision`, { method: 'PATCH', body: JSON.stringify({ decision }) });
    showToast(res.message, decision === 'Approved' ? 'success' : 'default');
    loadRequests();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function populateHospitalSelect() {
  try {
    const { data } = await apiFetch('/hospitals');
    document.getElementById('reqHospital').innerHTML =
      `<option value="">Select hospital</option>` +
      data.map(h => `<option value="${h.Hospital_ID}">${escapeHtml(h.Hospital_Name)}</option>`).join('');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openRequestModal() {
  document.getElementById('requestForm').reset();
  document.getElementById('reqDate').value = new Date().toISOString().slice(0, 10);
  populateHospitalSelect();
  document.getElementById('requestModal').classList.add('open');
}

function closeRequestModal() {
  document.getElementById('requestModal').classList.remove('open');
}

document.getElementById('requestForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    hospitalId: Number(document.getElementById('reqHospital').value),
    bloodGroup: document.getElementById('reqBloodGroup').value,
    unitsRequired: Number(document.getElementById('reqUnits').value),
    requestDate: document.getElementById('reqDate').value
  };
  try {
    await apiFetch('/requests', { method: 'POST', body: JSON.stringify(payload) });
    showToast('Request submitted.', 'success');
    closeRequestModal();
    loadRequests();
  } catch (err) {
    showToast(err.message, 'error');
  }
});

loadRequests();
