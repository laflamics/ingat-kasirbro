/**
 * Branch Setup Page
 * 
 * Shown after scanning QR code
 * Auto-populates Redis credentials from QR
 * Allows testing connection and saving configuration
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

interface SetupData {
  setupCode: string;
  redisUrl: string;
  redisToken: string;
  branchId: string;
  expiresAt: number;
}

export const BranchSetup: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState<'loading' | 'setup' | 'success'>('loading');
  const [setupData, setSetupData] = useState<SetupData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    loadSetupData();
  }, []);

  const loadSetupData = async () => {
    try {
      // Try to get from URL query params or location state
      const params = new URLSearchParams(location.search);
      const qrDataStr = params.get('data') || (location.state as any)?.qrData;

      if (!qrDataStr) {
        setError('No setup data provided. Please scan a QR code.');
        setStep('setup');
        return;
      }

      // Parse QR data
      const data = JSON.parse(qrDataStr) as SetupData;

      // Validate expiration
      if (data.expiresAt < Date.now()) {
        setError('Setup code has expired. Please generate a new one.');
        setStep('setup');
        return;
      }

      setSetupData(data);
      setStep('setup');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid QR code data');
      setStep('setup');
    }
  };

  const testConnection = async () => {
    if (!setupData) return;

    try {
      setIsTesting(true);
      setTestError(null);
      setTestResult(null);

      // Test Redis connection
      const response = await fetch('https://api.upstash.com/v2/databases/list', {
        headers: {
          Authorization: `Bearer ${setupData.redisToken}`,
        },
      });

      if (response.ok) {
        setTestResult('success');
      } else {
        throw new Error('Invalid credentials');
      }
    } catch (err) {
      setTestError(err instanceof Error ? err.message : 'Connection failed');
      setTestResult('error');
    } finally {
      setIsTesting(false);
    }
  };

  const saveConfiguration = async () => {
    if (!setupData) return;

    try {
      // Save to localStorage
      localStorage.setItem('redis:url', setupData.redisUrl);
      localStorage.setItem('redis:token', setupData.redisToken);
      localStorage.setItem('branch:id', setupData.branchId);
      localStorage.setItem('setup:code', setupData.setupCode);

      setStep('success');

      // Redirect after 2 seconds
      setTimeout(() => {
        navigate('/branch-selection');
      }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save configuration');
    }
  };

  const handleManualEntry = () => {
    // Navigate to manual entry page or form
    navigate('/server-management');
  };

  return (
    <div className="branch-setup-page">
      {step === 'loading' && (
        <div className="setup-container loading">
          <div className="spinner"></div>
          <p>Loading setup data...</p>
        </div>
      )}

      {step === 'setup' && (
        <div className="setup-container">
          <div className="setup-card">
            <div className="card-icon">⚙️</div>

            {error && (
              <div className="error-message">
                <p>{error}</p>
              </div>
            )}

            {!setupData ? (
              <>
                <h1>Manual Setup</h1>
                <p>No QR code data found. Please use the manual entry method.</p>
                <button onClick={handleManualEntry} className="btn btn-primary">
                  Go to Server Management
                </button>
              </>
            ) : (
              <>
                <h1>Setup Device Connection</h1>
                <p className="setup-instruction">
                  Setting up connection to branch: <strong>{setupData.branchId}</strong>
                </p>

                <div className="setup-details">
                  <div className="detail-item">
                    <label>Setup Code:</label>
                    <code>{setupData.setupCode}</code>
                  </div>

                  <div className="detail-item">
                    <label>Redis URL:</label>
                    <code className="url">{setupData.redisUrl}</code>
                  </div>

                  <div className="detail-item">
                    <label>Branch ID:</label>
                    <code>{setupData.branchId}</code>
                  </div>

                  <div className="detail-item">
                    <label>Expires in:</label>
                    <span>
                      {Math.floor((setupData.expiresAt - Date.now()) / 60000)} minutes
                    </span>
                  </div>
                </div>

                {testResult === 'success' && (
                  <div className="test-success">
                    <span className="checkmark">✓</span>
                    <p>Connection test passed!</p>
                  </div>
                )}

                {testResult === 'error' && (
                  <div className="test-error">
                    <span className="error-icon">✗</span>
                    <p>{testError || 'Connection test failed'}</p>
                  </div>
                )}

                <div className="setup-actions">
                  {testResult !== 'success' && (
                    <button
                      onClick={testConnection}
                      className="btn btn-secondary"
                      disabled={isTesting}
                    >
                      {isTesting ? 'Testing...' : 'Test Connection'}
                    </button>
                  )}

                  <button
                    onClick={saveConfiguration}
                    className="btn btn-primary"
                    disabled={testResult !== 'success'}
                  >
                    Save Configuration
                  </button>
                </div>

                <p className="setup-hint">
                  Test the connection first to ensure everything is configured correctly.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {step === 'success' && (
        <div className="setup-container success">
          <div className="success-card">
            <div className="success-icon">✓</div>
            <h1>Setup Complete!</h1>
            <p>Your device has been successfully configured.</p>
            <p className="redirecting">Redirecting to branch selection...</p>

            <button
              onClick={() => navigate('/branch-selection')}
              className="btn btn-primary"
            >
              Go to Branch Selection
            </button>
          </div>
        </div>
      )}

      <style>{`
        .branch-setup-page {
          min-height: 100vh;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 2rem;
        }

        .setup-container {
          width: 100%;
          max-width: 500px;
        }

        .setup-container.loading,
        .setup-container.success {
          text-align: center;
        }

        .spinner {
          width: 50px;
          height: 50px;
          border: 4px solid rgba(255, 255, 255, 0.3);
          border-top: 4px solid white;
          border-radius: 50%;
          animation: spin 1s linear infinite;
          margin: 0 auto 1rem;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .setup-container.loading p,
        .setup-container.success p {
          color: white;
          font-size: 1.1rem;
        }

        .setup-card,
        .success-card {
          background: white;
          border-radius: 12px;
          padding: 2.5rem;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
        }

        .card-icon,
        .success-icon {
          font-size: 3rem;
          text-align: center;
          margin-bottom: 1rem;
        }

        .success-icon {
          width: 70px;
          height: 70px;
          background: #28a745;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 1rem;
          color: white;
          font-size: 2rem;
        }

        h1 {
          margin: 0 0 0.5rem 0;
          font-size: 1.8rem;
          color: #333;
          text-align: center;
        }

        p {
          color: #666;
          text-align: center;
          margin: 0.5rem 0;
        }

        .setup-instruction {
          background: #f0f2f5;
          padding: 1rem;
          border-radius: 6px;
          margin: 1.5rem 0;
          font-size: 0.95rem;
        }

        .setup-instruction strong {
          color: #667eea;
        }

        .error-message {
          background: #f8d7da;
          color: #721c24;
          padding: 1rem;
          border-radius: 6px;
          margin-bottom: 1.5rem;
          border: 1px solid #f5c6cb;
        }

        .error-message p {
          margin: 0;
          text-align: left;
        }

        .setup-details {
          background: #f8f9fa;
          padding: 1.5rem;
          border-radius: 6px;
          margin: 1.5rem 0;
          text-align: left;
        }

        .detail-item {
          margin-bottom: 1rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid #e0e0e0;
        }

        .detail-item:last-child {
          margin-bottom: 0;
          padding-bottom: 0;
          border-bottom: none;
        }

        .detail-item label {
          display: block;
          font-weight: 500;
          color: #333;
          margin-bottom: 0.5rem;
          font-size: 0.9rem;
        }

        code {
          display: block;
          background: white;
          padding: 0.75rem;
          border-radius: 4px;
          border: 1px solid #ddd;
          font-family: 'Courier New', monospace;
          font-size: 0.85rem;
          word-break: break-all;
          color: #333;
        }

        code.url {
          font-size: 0.75rem;
        }

        .test-success {
          background: #d4edda;
          color: #155724;
          padding: 1rem;
          border-radius: 6px;
          margin: 1rem 0;
          text-align: center;
          border: 1px solid #c3e6cb;
        }

        .test-success .checkmark {
          font-size: 1.5rem;
          display: block;
          margin-bottom: 0.5rem;
        }

        .test-success p {
          margin: 0;
          color: #155724;
        }

        .test-error {
          background: #f8d7da;
          color: #721c24;
          padding: 1rem;
          border-radius: 6px;
          margin: 1rem 0;
          text-align: center;
          border: 1px solid #f5c6cb;
        }

        .test-error .error-icon {
          font-size: 1.5rem;
          display: block;
          margin-bottom: 0.5rem;
        }

        .test-error p {
          margin: 0;
          color: #721c24;
        }

        .setup-actions {
          display: flex;
          gap: 1rem;
          margin: 2rem 0 1.5rem 0;
        }

        .btn {
          flex: 1;
          padding: 0.75rem 1rem;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 1rem;
          font-weight: 500;
          transition: all 0.3s;
        }

        .btn-primary {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
        }

        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .btn-secondary {
          background: white;
          color: #667eea;
          border: 2px solid #667eea;
        }

        .btn-secondary:hover:not(:disabled) {
          background: #f0f2f5;
        }

        .setup-hint {
          font-size: 0.85rem;
          color: #999;
          margin: 1rem 0 0 0;
        }

        .redirecting {
          color: #28a745;
          font-weight: 500;
        }

        .success-card {
          text-align: center;
        }

        .success-card h1 {
          color: #28a745;
        }

        @media (max-width: 600px) {
          .setup-card,
          .success-card {
            padding: 1.5rem;
          }

          h1 {
            font-size: 1.5rem;
          }

          .setup-actions {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  );
};

export default BranchSetup;
