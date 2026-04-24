'use client';

import { useState } from 'react';

const TreeRenderer = ({ node, treeObj, isRoot = false }) => {
  const children = Object.keys(treeObj);
  
  return (
    <div className="tree-node">
      <div className={`tree-label ${isRoot ? 'root-node' : ''}`}>
        {node}
      </div>
      {children.length > 0 && (
        <div className="tree-children">
          {children.map((child) => (
            <TreeRenderer key={child} node={child} treeObj={treeObj[child]} />
          ))}
        </div>
      )}
    </div>
  );
};

export default function Home() {
  const [inputVal, setInputVal] = useState('["A->B", "A->C", "B->D", "C->E", "E->F", "X->Y", "Y->Z", "Z->X", "P->Q", "Q->R", "G->H", "G->H", "G->I", "hello", "1->2", "A->"]');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    let parsedData = [];
    try {
      parsedData = JSON.parse(inputVal);
      if (!Array.isArray(parsedData)) {
        throw new Error('Input must be a JSON array of strings');
      }
    } catch (err) {
      setError('Invalid JSON format. Please ensure it is a valid array of strings.');
      setLoading(false);
      return;
    }

    try {
      const response = await fetch('/bfhl', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: parsedData })
      });

      const data = await response.json();

      if (!response.ok) {
         setError(data.message || 'An error occurred during processing.');
      } else {
         setResult(data);
      }
    } catch (err) {
      setError('Failed to connect to the API.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="header">
        <h1>Graph Validator</h1>
        <p>A highly cohesive node processor & tree visualizer.</p>
      </div>

      <div className="main-content">
        <div className="panel input-panel">
          <h3>Input Data</h3>
          <p className="helper-text">
            Enter a JSON array of edge definitions. Ensure formatting represents node parents to children using the standard operator: <code>X-&gt;Y</code>
          </p>
          <textarea
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder='["A->B", "A->C"]'
          />
          <button 
            className="btn" 
            onClick={handleSubmit} 
            disabled={loading || !inputVal.trim()}
          >
            {loading ? <div className="loader"></div> : 'Process Graph'}
          </button>
          
          {error && <div className="error-message">{error}</div>}
        </div>

        <div className="panel result-panel">
          {!result && !loading && (
            <div className="empty-state">
              <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M14 10l-2 1m0 0l-2-1m2 1v2.5M20 7l-2 1m2-1l-2-1m2 1v2.5M14 4l-2-1-2 1M4 7l2-1M4 7l2 1M4 7v2.5M12 21l-2-1m2 1l2-1m-2 1v-2.5M6 18l-2-1v-2.5M18 18l2-1v-2.5"></path>
              </svg>
              <p>Process your node inputs to reveal their structural hierarchies</p>
            </div>
          )}

          {loading && (
            <div className="empty-state">
              <div className="loader" style={{ width: '40px', height: '40px', borderColor: 'rgba(99, 102, 241, 0.2)', borderTopColor: '#6366f1' }}></div>
              <p style={{ marginTop: '1rem', color: '#6366f1' }}>Analyzing graph...</p>
            </div>
          )}

          {result && !loading && (
            <div className="results-container">
              <div className="card-grid">
                <div className="stat-card">
                  <div className="stat-value">{result.summary.total_trees}</div>
                  <div className="stat-label">Valid Trees</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{result.summary.total_cycles}</div>
                  <div className="stat-label">Total Cycles</div>
                </div>
                <div className="stat-card">
                  <div className="stat-value">{result.summary.largest_tree_root || 'N/A'}</div>
                  <div className="stat-label">Largest Root</div>
                </div>
              </div>

              {result.invalid_entries.length > 0 && (
                <>
                  <h3 className="section-title">Invalid Entries</h3>
                  <div className="chip-container">
                    {result.invalid_entries.map((entry, i) => (
                      <span key={i} className="chip invalid">{entry}</span>
                    ))}
                  </div>
                </>
              )}

              {result.duplicate_edges.length > 0 && (
                <>
                  <h3 className="section-title">Duplicate Edges</h3>
                  <div className="chip-container">
                    {result.duplicate_edges.map((entry, i) => (
                      <span key={i} className="chip duplicate">{entry}</span>
                    ))}
                  </div>
                </>
              )}

              <h3 className="section-title">Hierarchies Generated</h3>
              {result.hierarchies.length === 0 ? (
                <p className="helper-text">No valid hierarchies could be generated from the given nodes.</p>
              ) : (
                <div className="hierarchies-list">
                  {result.hierarchies.map((hier, index) => (
                    <div className="tree-card" key={index}>
                      <div className="tree-header">
                        <div className="tree-title">
                          Root Node: {hier.root}
                        </div>
                        {hier.has_cycle ? (
                          <span className="badge cycle">Cycle Detected</span>
                        ) : (
                          <span className="badge depth">Depth: {hier.depth}</span>
                        )}
                      </div>
                      <div className="tree-container">
                        <div className="tree-root-element">
                           {!hier.has_cycle ? (
                              <TreeRenderer 
                                node={hier.root} 
                                treeObj={hier.tree[hier.root] || {}} 
                                isRoot={true} 
                              />
                           ) : (
                              <div className="tree-node">
                                <div className="tree-label root-node">{hier.root}</div>
                                <div className="helper-text" style={{marginTop: '0.5rem', marginLeft: '1rem'}}>
                                  Tree structure withheld heavily cyclic node.
                                </div>
                              </div>
                           )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

            </div>
          )}
        </div>
      </div>
    </div>
  );
}
