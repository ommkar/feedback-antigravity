import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import api from '../../utils/api';

const COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899'];
const RATING_COLORS = { 1: '#ef4444', 2: '#f59e0b', 3: '#eab308', 4: '#10b981', 5: '#6366f1' };

export default function FacultyAnalysis() {
  const { formId } = useParams();
  const navigate = useNavigate();
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadAnalysis(); }, [formId]);

  const loadAnalysis = async () => {
    try {
      const data = await api.get(`/analysis/form/${formId}`);
      setAnalysis(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="spinner"></div>;
  if (!analysis) return <div className="alert alert-error">Analysis not found.</div>;

  const coChartData = analysis.coAttainment.map(co => ({
    name: co.code,
    percentage: co.percentageScore,
    threshold: co.threshold,
  }));

  const overallDistribution = [];
  for (let r = 1; r <= 5; r++) {
    const count = analysis.questionAnalysis.reduce((sum, q) => sum + (q.distribution[r] || 0), 0);
    overallDistribution.push({ name: `${r} Star`, value: count, rating: r });
  }

  return (
    <div>
      <div className="page-header">
        <button className="btn btn-secondary btn-sm mb-12" onClick={() => navigate('/faculty')}>← Back</button>
        <h2>{analysis.formTitle}</h2>
        <p>{analysis.subject.name} ({analysis.subject.code}) — {analysis.course.name}</p>
      </div>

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
          <div className="stat-value">{analysis.coAttainment.filter(c => c.attained).length}/{analysis.coAttainment.length}</div>
          <div className="stat-label">COs Attained</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{analysis.questionAnalysis.length}</div>
          <div className="stat-label">Questions</div>
        </div>
      </div>

      {/* CO Attainment Chart */}
      <div className="grid-2 mb-24">
        <div className="chart-container">
          <h3>📊 CO Attainment (%)</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={coChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
              <Tooltip contentStyle={{ background: '#1a2235', border: '1px solid rgba(99,102,241,0.2)', borderRadius: '8px', color: '#f1f5f9' }} />
              <Bar dataKey="percentage" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="threshold" fill="rgba(239,68,68,0.3)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="chart-container">
          <h3>🥧 Overall Rating Distribution</h3>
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

      {/* CO Attainment Details */}
      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📋 CO Attainment Details</h3>
      <div className="grid-2 mb-24">
        {analysis.coAttainment.map(co => (
          <div key={co.id} className="card">
            <div className="flex-between mb-12">
              <strong style={{ fontSize: '1rem' }}>{co.code}</strong>
              <span className={`badge ${co.attained ? 'badge-success' : 'badge-danger'}`}>
                {co.attained ? 'Attained' : 'Not Attained'}
              </span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>{co.description}</p>
            <div className="flex-between mb-12" style={{ fontSize: '0.8125rem' }}>
              <span>Score: <strong>{co.percentageScore}%</strong></span>
              <span style={{ color: 'var(--text-muted)' }}>Threshold: {co.threshold}%</span>
            </div>
            <div className="progress-bar">
              <div
                className={`progress-fill ${co.attained ? 'success' : 'danger'}`}
                style={{ width: `${Math.min(co.percentageScore, 100)}%` }}
              ></div>
            </div>
          </div>
        ))}
      </div>

      {/* Question-wise Analysis */}
      <h3 className="mb-12" style={{ fontSize: '1.125rem' }}>📝 Question-wise Analysis</h3>
      <div className="data-table-wrapper mb-24">
        <table className="data-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Question</th>
              <th>CO</th>
              <th>Avg Rating</th>
              <th>Score %</th>
              <th>Responses</th>
            </tr>
          </thead>
          <tbody>
            {analysis.questionAnalysis.map(q => (
              <tr key={q.questionId}>
                <td>{q.questionOrder}</td>
                <td style={{ maxWidth: '300px', color: 'var(--text-primary)' }}>{q.questionText}</td>
                <td><span className="badge badge-info">{q.courseOutcome.code}</span></td>
                <td style={{ fontWeight: 600 }}>{q.averageRating}/5</td>
                <td>
                  <span className={q.percentageScore >= 75 ? '' : ''} style={{ color: q.percentageScore >= 75 ? 'var(--accent-success)' : 'var(--accent-danger)', fontWeight: 600 }}>
                    {q.percentageScore}%
                  </span>
                </td>
                <td>{q.totalAnswers}</td>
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
              <div className="suggestion-type">
                {s.area ? `CO: ${s.area}` : `Question: ${s.courseOutcome}`}
              </div>
              <p>{s.suggestion}</p>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
