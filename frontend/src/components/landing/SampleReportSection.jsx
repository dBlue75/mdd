import React from 'react';
import { BRAND } from '../../constants/theme';
import { Section, H2 } from './landingBits';
import SampleReportCard from './SampleReportCard';

export default function SampleReportSection() {
  return (
    <Section background={BRAND.paper}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 56, alignItems: 'center' }}>
        <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <H2>The report your auditors will read</H2>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.6, maxWidth: 520 }}>
            Each check produces a risk level, a recommendation and the signals behind it, in a report you can print and file.
          </p>
        </div>
        <div style={{ flex: '1 1 420px', minWidth: 0 }}>
          <SampleReportCard variant="full" />
        </div>
      </div>
    </Section>
  );
}
