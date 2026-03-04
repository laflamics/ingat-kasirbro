/**
 * Analytics Consent Component
 * Reusable checkbox component for analytics consent
 */

import React from 'react';
import { Check } from 'lucide-react';

interface AnalyticsConsentProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  showDetails?: boolean;
  className?: string;
}

export const AnalyticsConsent: React.FC<AnalyticsConsentProps> = ({
  checked,
  onChange,
  showDetails = true,
  className = '',
}) => {
  return (
    <div className={`space-y-3 ${className}`}>
      {/* Main checkbox */}
      <label className="flex items-start gap-3 cursor-pointer group">
        <div className="flex-shrink-0 mt-1">
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            className="w-5 h-5 rounded accent-blue-600 cursor-pointer"
          />
        </div>
        <div className="flex-1">
          <div className="font-medium text-gray-900 group-hover:text-blue-600 transition">
            I consent to analytics data collection
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Help us improve Ingat Kasir by sharing usage data
          </p>
        </div>
      </label>

      {/* Detailed explanation */}
      {showDetails && (
        <div className="ml-8 p-3 bg-blue-50 rounded-lg border border-blue-100">
          <p className="text-sm text-gray-700 mb-2">
            <strong>What data we collect:</strong>
          </p>
          <ul className="text-xs text-gray-600 space-y-1 ml-4">
            <li className="flex items-start gap-2">
              <Check className="w-3 h-3 mt-0.5 flex-shrink-0 text-blue-600" />
              <span>Daily order counts and revenue totals</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-3 h-3 mt-0.5 flex-shrink-0 text-blue-600" />
              <span>Product category performance metrics</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-3 h-3 mt-0.5 flex-shrink-0 text-blue-600" />
              <span>Payment method usage statistics</span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-3 h-3 mt-0.5 flex-shrink-0 text-blue-600" />
              <span>Device & feature usage patterns</span>
            </li>
          </ul>

          <p className="text-xs text-gray-600 mt-3">
            <strong>Data Protection:</strong>
          </p>
          <p className="text-xs text-gray-600">
            • Data is encrypted in transit
            <br />
            • Never shared with third parties
            <br />
            • You can change this anytime in Settings
            <br />
            • Read our{' '}
            <a
              href="/terms-and-conditions"
              className="text-blue-600 hover:underline"
            >
              full privacy policy
            </a>
          </p>
        </div>
      )}
    </div>
  );
};

export default AnalyticsConsent;
