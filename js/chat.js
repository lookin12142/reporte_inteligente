// ==========================
// Configuración del webhook
// ==========================
const config = {
  webhookUrl: 'https://n8n.smartclic.pe/webhook/testsql',
  userId: 'USR-41244',
  tenantId: 'TENANT-ACME',
  channel: 'web',
  ruc: '2012344125639',
  razon_social: 'ACME S.A.C.',
  sessionId: 'TENANT-ACME:USR-512512'
};

// ==========================
// Elementos del DOM
// ==========================
const log = document.getElementById('log');
const input = document.getElementById('input');
const btn = document.getElementById('send');
const tableContainer = document.getElementById('tableContainer'); // Contenedor para la tabla

// ==========================
// Función para mostrar mensajes
// ==========================
function addMsg(text, who = 'server') {
  const wrap = document.createElement('div');
  wrap.className = 'msg';
  const bubble = document.createElement('div');
  bubble.className = 'bubble ' + (who === 'me' ? 'from-me' : 'from-server');
  bubble.textContent = text;
  wrap.appendChild(bubble);
  log.appendChild(wrap);
  log.scrollTop = log.scrollHeight;
}

// ==========================
// Normalizar datos para gráficos
// ==========================
function normalizeChartData(data) {
  console.log('📦 Datos crudos del servidor:', data);

  if (!data || !data.datos_sql) return { chartData: [], tipoGrafico: null, comentarios: '' };

  const chartData = data.datos_sql.map(item => ({
    label: item.CLIENTE || item.Moneda || item.TipoDocumento || 'Sin etiqueta',
    value: Number(item.CantidadVentas || item.CANTIDAD || item.TotalVentas || 0)
  }));

  console.log('✅ Datos normalizados para Chart.js:', chartData);

  return { chartData, tipoGrafico: data.tipo_grafico, comentarios: data.comentarios };
}

// ==========================
// Generar gráficos
// ==========================
function generarGraficos(chartDataObj) {
  const { chartData, tipoGrafico } = chartDataObj;
  console.log('🎨 Tipo de gráfico:', tipoGrafico);

  if (!chartData || chartData.length === 0) {
    console.warn('⚠️ No hay datos para graficar.');
    return;
  }

  const labels = chartData.map(d => d.label);
  const values = chartData.map(d => d.value);
  const colores = ['#2563eb','#f87171','#34d399','#fbbf24','#a78bfa','#60a5fa','#f97316','#ec4899','#10b981','#3b82f6'];

  // Limpiar gráficos anteriores
  ['pieChart','barChart','lineChart'].forEach(id => {
    const canvas = document.getElementById(id);
    if (canvas.chart) canvas.chart.destroy();
  });

  if (tipoGrafico === 'grafico_circular') {
    const pie = new Chart(document.getElementById('pieChart'), {
      type: 'pie',
      data: { labels, datasets: [{ data: values, backgroundColor: colores }] }
    });
    document.getElementById('pieChart').chart = pie;

  } else if (tipoGrafico === 'grafico_barras') {
    const bar = new Chart(document.getElementById('barChart'), {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Cantidad', data: values, backgroundColor: colores }] },
      options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
    document.getElementById('barChart').chart = bar;

  } else if (tipoGrafico === 'grafico_lineal') {
    const line = new Chart(document.getElementById('lineChart'), {
      type: 'line',
      data: { labels, datasets: [{ label: 'Cantidad', data: values, borderColor: '#2563eb', backgroundColor: 'rgba(37, 99, 235, 0.2)', fill: true, tension: 0.4 }] },
      options: { responsive: true, scales: { y: { beginAtZero: true } } }
    });
    document.getElementById('lineChart').chart = line;

  } else {
    console.warn('⚠️ Tipo de gráfico no reconocido o no definido.');
  }
}

// ==========================
// Generar tabla tipo Excel
function generarTabla(chartDataObj) {
  const { chartData, tipoGrafico } = chartDataObj;

  // Solo mostrar la tabla si hay gráfico (no "sin_grafico")
  if (tipoGrafico === 'sin_grafico') {
    const tableContainer = document.getElementById('table-container');
    if (tableContainer) tableContainer.innerHTML = ''; // limpiar tabla si existía
    return;
  }

  // Si hay gráfico, crear la tabla
  const tableContainer = document.getElementById('table-container');
  if (!tableContainer) return;

  let html = '<table class="data-table"><thead><tr>';
  if (chartData.length > 0) {
    Object.keys(chartData[0]).forEach(key => {
      html += `<th>${key}</th>`;
    });
    html += '</tr></thead><tbody>';
    chartData.forEach(row => {
      html += '<tr>';
      Object.values(row).forEach(val => {
        html += `<td>${val}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    tableContainer.innerHTML = html;
  }
}

// ==========================
// Enviar mensaje al webhook
// ==========================
async function sendMessage() {
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  addMsg(text, 'me');

  const body = {
    userId: config.userId,
    tenantId: config.tenantId,
    channel: config.channel,
    ruc: config.ruc,
    razon_social: config.razon_social,
    sessionId: config.sessionId,
    message: text,
    timestamp: new Date().toISOString()
  };

  btn.disabled = true;
  try {
    const res = await fetch(config.webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const responseText = await res.text();
      console.error('❌ Error del servidor:', res.status, res.statusText, responseText);
      addMsg(`❌ Error ${res.status}: ${res.statusText}`, 'server');
      return;
    }

    const data = await res.json();
    console.log('📬 Respuesta recibida del webhook:', data);

    const chartDataObj = normalizeChartData(data);

    if (chartDataObj.comentarios) addMsg(chartDataObj.comentarios, 'server');

    generarGraficos(chartDataObj);
    generarTabla(chartDataObj); // <-- Mostrar tabla junto al gráfico

  } catch (err) {
    console.error('🚫 Error al conectar con el webhook:', err);
    addMsg('🚫 Error al conectar con el webhook:\n' + err.message, 'server');
  } finally {
    btn.disabled = false;
  }
}

// ==========================
// Listeners
// ==========================
btn.addEventListener('click', sendMessage);
input.addEventListener('keydown', e => { if (e.key === 'Enter') sendMessage(); });

// ==========================
// Mensaje inicial
// ==========================
addMsg('Simulador listo. Envía un mensaje para probar el flujo n8n.', 'server');
