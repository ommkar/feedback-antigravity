import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, LineChart, Line } from 'recharts';
import api from '../../utils/api';

const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];
const RATING_COLORS = { 1: '#ef4444', 2: '#f59e0b', 3: '#eab308', 4: '#10b981', 5: '#6366f1' };

export default function AdminReports() {
  const { formId } = useParams();
  const navigate = useNavigate();
  const [forms, setForms] = useState([]);
  const [selectedFormId, setSelectedFormId] = useState(formId || '');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadForms();
  }, []);

  useEffect(() => {
    if (selectedFormId) loadAnalysis(selectedFormId);
  }, [selectedFormId]);

  useEffect(() => {
    if (formId) setSelectedFormId(formId);
  }, [formId]);

  const loadForms = async () => {
    try {
      const data = await api.get('/feedback/forms');
      setForms(data);
    } catch (err) { console.error(err); }
  };

  const loadAnalysis = async (id) => {
    setLoading(true);
    try {
      const data = await api.get(`/analysis/form/${id}`);
      setAnalysis(data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const exportCSV = () => {
    if (!analysis) return;
    let csv = 'Question,CO,Average Rating,Percentage Score,Responses\n';
    analysis.questionAnalysis.forEach(q => {
      csv += `"${q.questionText}",${q.courseOutcome.code},${q.averageRating},${q.percentageScore}%,${q.totalAnswers}\n`;
    });
    csv += '\nCO Attainment\nCO Code,Description,Average Rating,Percentage,Attained\n';
    analysis.coAttainment.forEach(co => {
      csv += `${co.code},"${co.description}",${co.averageRating},${co.percentageScore}%,${co.attained ? 'Yes' : 'No'}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `feedback-report-${analysis.formTitle.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const coChartData = analysis?.coAttainment?.map(co => ({
    name: co.code,
    percentage: co.percentageScore,
    threshold: co.threshold,
  })) || [];

  const questionChartData = analysis?.questionAnalysis?.map(q => ({
    name: `Q${q.questionOrder}`,
    rating: q.averageRating,
    percentage: q.percentageScore,
  })) || [];

  const overallDistribution = [];
  if (analysis) {
    for (let r = 1; r <= 5; r++) {
      const count = analysis.questionAnalysis.reduce((sum, q) => sum + (q.distribution[r] || 0), 0);
      overallDistribution.push({ name: `${r} Star`, value: count, rating: r });
    }
  }

  return (
    <div>
      <div className="page-header">
        <h2>Reports & Analysis</h2>
        <p>View detailed feedback analysis and CO attainment reports</p>
      </div>

      {/* Form Selector */}
      <div className="card mb-24">
        <div className="flex-between">
          <div className="form-group" style={{ flex: 1, marginBottom: 0, marginRight: '16px' }}>
            <label className="form-label">Select Feedback Form</label>
            <select
              className="form-select"
              value={selectedFormId}
              onChange={e => { setSelectedFormId(e.target.value); navigate(`/admin/reports/${e.target.value}`); }}
            >
              <option value="">Choose a form to view report...</option>
              {forms.map(f => (
                <option key={f.id} value={f.id}>
                  {f.title} — {f.subject?.name} ({f._count?.responses || 0} responses)
                </option>
              ))}
            </select>
          </div>
          {analysis && (
            <button className="btn btn-secondary" onClick={exportCSV} style={{ marginTop: '20px' }}>
              📥 Export CSV
            </button>
          )}
        </div>
      </div>

      {loading && <div className="spinner"></div>}

      {analysis && !loading && (
        <>
          {/* Summary Stats */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-value">{analysis.totalResponses}</div>
              <div className="stat-label">Total Responses</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{analysis.overallAverage}/5</div>
              <div className="stat-label">Overall Average</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ color: 'var(--accent-success)' }}>
                {analysis.coAttainment.filter(c => c.attained).length}/{analysis.coAttainment.length}
              </div>
              <div className="stat-label">COs Attained (≥75%)</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{Math.round((analysis.overallAverage / 5) * 100)}%</div>
              <div className="stat-label">Overall Score</div>
            </div>
          </div>

          {/* Charts Row 1 */}
          <div className="grid-2 mb-24">
            <div className="chart-container">
              <h3>📊 CO Attainment vs Threshold</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={coChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: '#1a2235', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '8px', color: '#f1f5f9' }} />
                  <Legend />
                  <Bar dataKey="percentage" name="Score %" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="threshold" name="Threshold %" fill="rgba(239,68,68,0.4)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="chart-container">
              <h3>🥧 Rating Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={overallDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={100} dataKey="value" label={({ name, value }) => `${name}: ${value}`}>
                    {overallDistribution.map((entry, i) => (
                      <Cell key={i} fill={RATING_COLORS[entry.rating]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: '#1a2235', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '8px', color: '#f1f5f9' }} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="chart-container mb-24">
            <h3>📈 Question-wise Performance Trend</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={questionChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 5]} />
                <Tooltip contentStyle={{ background: '#1a2235', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '8px', color: '#f1f5f9' }} />
                <Legend />
                <Line type="monotone" dataKey="rating" name="Avg Rating" stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1', r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* CO Details */}
          <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📋 CO Attainment Details</h3>
          <div className="grid-2 mb-24">
            {analysis.coAttainment.map(co => (
              <div key={co.id} className="card">
                <div className="flex-between mb-12">
                  <strong>{co.code}</strong>
                  <span className={`badge ${co.attained ? 'badge-success' : 'badge-danger'}`}>
                    {co.attained ? '✅ Attained' : '❌ Not Attained'}
                  </span>
                </div>
                <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>{co.description}</p>
                <div className="flex-between mb-12" style={{ fontSize: '0.875rem' }}>
                  <span>Avg: <strong>{co.averageRating}/5</strong></span>
                  <span style={{ fontWeight: 700, color: co.attained ? 'var(--accent-success)' : 'var(--accent-danger)' }}>{co.percentageScore}%</span>
                </div>
                <div className="progress-bar">
                  <div className={`progress-fill ${co.attained ? 'success' : 'danger'}`} style={{ width: `${Math.min(co.percentageScore, 100)}%` }}></div>
                </div>
              </div>
            ))}
          </div>

          {/* Question Table */}
          <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📝 Detailed Question Analysis</h3>
          <div className="data-table-wrapper mb-24">
            <table className="data-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Question</th>
                  <th>CO</th>
                  <th>Rating</th>
                  <th>Score</th>
                  <th>Distribution</th>
                </tr>
              </thead>
              <tbody>
                {analysis.questionAnalysis.map(q => (
                  <tr key={q.questionId}>
                    <td>{q.questionOrder}</td>
                    <td style={{ maxWidth: '280px', color: 'var(--text-primary)' }}>{q.questionText}</td>
                    <td><span className="badge badge-info">{q.courseOutcome.code}</span></td>
                    <td style={{ fontWeight: 700 }}>{q.averageRating}</td>
                    <td style={{ fontWeight: 700, color: q.percentageScore >= 75 ? 'var(--accent-success)' : 'var(--accent-danger)' }}>
                      {q.percentageScore}%
                    </td>
                    <td>
                      <div className="flex-row gap-8" style={{ fontSize: '0.6875rem' }}>
                        {[1, 2, 3, 4, 5].map(r => (
                          <span key={r} style={{ color: RATING_COLORS[r] }}>{r}★:{q.distribution[r]}</span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Suggestions */}
          {analysis.suggestions.length > 0 && (
            <>
              <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>💡 Improvement Suggestions</h3>
              {analysis.suggestions.map((s, i) => (
                <div key={i} className="suggestion-card">
                  <div className="suggestion-type">{s.area ? `CO: ${s.area}` : `Question`}</div>
                  <p>{s.suggestion}</p>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {!selectedFormId && !loading && (
        <div className="empty-state">
          <div style={{ fontSize: '3rem' }}>📊</div>
          <h3>Select a feedback form</h3>
          <p>Choose a form from the dropdown above to view its report and analysis.</p>
        </div>
      )}
    </div>
  );
}
