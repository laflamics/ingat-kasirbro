import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';

export default function TermsAndConditions() {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    section1: true,
  });

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const sections = [
    {
      id: 'section1',
      title: '1. Service Agreement',
      content: `
Ingat Kasir is a point-of-sale system designed for small to medium businesses.

• Service is provided "as-is" without any warranties
• License is granted to individual user accounts
• License is non-transferable and non-exclusive
• Account is personal and should not be shared
• Noxtiz reserves the right to modify service with 30-day notice
• Excessive API usage may result in account suspension
      `,
    },
    {
      id: 'section2',
      title: '2. Data Collection & Privacy',
      content: `
Your data privacy is important to us.

DATA WE COLLECT:
• Order information (timestamps, items, prices)
• Product/inventory data
• User account information (email, username)
• Business information (branch name, location)
• Payment information (method only, not card details)
• Device information (device ID, app version)

DATA WE DO NOT COLLECT:
• Payment card details (handled by payment gateway)
• Customer credit card information
• Employee passwords

DATA USAGE:
• Analytics and reporting only
• Licensing verification
• Service improvement
• Security and fraud prevention

DATA SECURITY:
• All data encrypted in transit (HTTPS/TLS)
• Data stored in secure Redis instances
• Regular security audits
• No data shared with 3rd parties without consent
      `,
    },
    {
      id: 'section3',
      title: '3. Analytics & Reporting',
      content: `
Ingat Kasir collects analytics to help you understand your business performance.

ANALYTICS COLLECTED:
• Daily/weekly/monthly revenue
• Transaction counts
• Product performance
• Category analysis
• Payment method breakdown
• Staff performance metrics
• System uptime and performance

PURPOSE:
• Licensing verification (ensuring legitimate use)
• Business intelligence reporting
• System improvement and optimization
• Investor reporting (with your permission)

YOU CAN:
• Enable/disable analytics collection
• Control data sharing preferences
• Request data export anytime
• Delete analytics data (except licensing metadata)

DATA RETENTION:
• Daily metrics: 90 days
• Monthly summaries: 2 years
• Licensing data: Duration of license
      `,
    },
    {
      id: 'section4',
      title: '4. Multi-Device & Branch Support',
      content: `
Ingat Kasir supports multiple devices and branches for enterprise use.

MULTI-DEVICE SETUP:
• Each device requires unique installation
• Devices can sync data via Redis
• Data consistency is best-effort basis
• Network disconnections may cause temporary sync delays

BRANCH MANAGEMENT:
• Owner can create and manage multiple branches
• Each branch has independent data
• Branch managers have restricted access
• Staff assigned to branches only

DATA CONSISTENCY:
• Changes sync within 5 minutes typically
• Last-write-win conflict resolution
• No guarantee of real-time consistency
• Always verify critical data

OWNER ANALYTICS:
• Owner's personal Redis for aggregated analytics
• Batch syncs daily from all branches
• Owner controls data retention
      `,
    },
    {
      id: 'section5',
      title: '5. Liability & Warranty',
      content: `
DISCLAIMERS:
• Service provided "as-is" without warranties
• Noxtiz not liable for:
  - Data loss or corruption
  - Business interruption or loss of profits
  - Unauthorized access to accounts
  - Third-party service failures
  - Network connectivity issues

USER RESPONSIBILITIES:
• You are responsible for data backups
• You are responsible for account security
• You are responsible for license compliance
• You are responsible for data privacy (if you collect customer data)

SERVICE AVAILABILITY:
• We aim for 99% uptime (not guaranteed)
• Scheduled maintenance may cause downtime
• Emergency maintenance may occur without notice
• We notify of planned maintenance when possible

LIABILITY LIMIT:
• Maximum liability: refund of fees paid in past 30 days
• In no case shall Noxtiz be liable for indirect damages
      `,
    },
    {
      id: 'section6',
      title: '6. Changes to Terms',
      content: `
MODIFICATIONS:
• Noxtiz may update terms at any time
• Material changes require 30-day notice
• You will be notified via email
• Continued use after notice = acceptance

VERSION HISTORY:
• Users must accept latest version
• Previous versions archived for reference
• Acceptance tracked and stored
• Audit log maintained for compliance

YOUR OPTIONS:
• Accept new terms and continue using service
• Stop using service (no penalties)
• Request export of your data before terminating

CONTACT:
For questions about these terms, contact us at:
support@noxtizpos.com
      `,
    },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: '20px',
        background: 'linear-gradient(135deg, #0a0a0f 0%, #151520 50%, #1f1f2e 100%)',
      }}
    >
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: 'center', marginBottom: '40px' }}
        >
          <h1
            style={{
              fontSize: '32px',
              fontWeight: 800,
              background: 'linear-gradient(135deg, #00ff88, #00d4ff)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              marginBottom: '8px',
            }}
          >
            Terms & Conditions
          </h1>
          <p style={{ color: '#a0a0b0', marginBottom: '20px' }}>
            Last Updated: January 24, 2026
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(255, 193, 7, 0.1)',
              border: '1px solid #ffc107',
              borderRadius: '8px',
              padding: '12px',
              marginBottom: '20px',
            }}
          >
            <AlertCircle size={20} color="#ffc107" style={{ flexShrink: 0 }} />
            <p style={{ color: '#ffc107', fontSize: '14px', margin: 0 }}>
              Please read and understand these terms before using Ingat Kasir
            </p>
          </div>
        </motion.div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {sections.map((section, index) => (
            <motion.div
              key={section.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="card glass"
              style={{
                cursor: 'pointer',
                border: '1px solid #2a2a3a',
              }}
              onClick={() => toggleSection(section.id)}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '16px',
                }}
              >
                <h3
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    color: '#ffffff',
                    margin: 0,
                  }}
                >
                  {section.title}
                </h3>
                <motion.div
                  animate={{ rotate: expandedSections[section.id] ? 180 : 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {expandedSections[section.id] ? (
                    <ChevronUp size={20} color="#00ff88" />
                  ) : (
                    <ChevronDown size={20} color="#a0a0b0" />
                  )}
                </motion.div>
              </div>

              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{
                  height: expandedSections[section.id] ? 'auto' : 0,
                  opacity: expandedSections[section.id] ? 1 : 0,
                }}
                transition={{ duration: 0.3 }}
                style={{
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    padding: '0 16px 16px 16px',
                    borderTop: '1px solid #2a2a3a',
                    marginTop: '8px',
                  }}
                >
                  <pre
                    style={{
                      fontFamily: 'inherit',
                      fontSize: '14px',
                      lineHeight: '1.6',
                      color: '#a0a0b0',
                      whiteSpace: 'pre-wrap',
                      wordWrap: 'break-word',
                      margin: 0,
                    }}
                  >
                    {section.content.trim()}
                  </pre>
                </div>
              </motion.div>
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          style={{
            marginTop: '40px',
            padding: '20px',
            background: 'rgba(0, 255, 136, 0.1)',
            border: '1px solid #00ff88',
            borderRadius: '8px',
            textAlign: 'center',
          }}
        >
          <p style={{ color: '#a0a0b0', marginBottom: '12px' }}>
            By using Ingat Kasir, you agree to these terms and conditions.
          </p>
          <p style={{ color: '#a0a0b0', fontSize: '12px', marginBottom: '16px' }}>
            If you do not agree, please do not use this service.
          </p>
          <button
            className="btn btn-primary"
            onClick={() => window.history.back()}
            style={{
              width: 'auto',
            }}
          >
            Back to Sign Up
          </button>
        </motion.div>

        <div style={{ marginTop: '40px', marginBottom: '40px', textAlign: 'center' }}>
          <p style={{ color: '#666', fontSize: '12px' }}>
            Questions? Contact: support@noxtizpos.com
          </p>
        </div>
      </div>
    </div>
  );
}
