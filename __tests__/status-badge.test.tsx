import React from 'react';
import { render } from '@testing-library/react-native';

import { StatusBadge } from '@/components/StatusBadge';
import { STATUS_LIST } from '@/lib/theme-tokens';

describe('StatusBadge', () => {
  it('renderiza todos os 5 status com rótulo em pt-BR e acessibilidade', async () => {
    for (const statusToken of STATUS_LIST) {
      const { getByText, getByLabelText, unmount } = await render(
        <StatusBadge status={statusToken.key} />
      );

      expect(getByText(statusToken.label)).toBeTruthy();
      const container = getByLabelText(`Status: ${statusToken.label}`);
      expect(container).toBeTruthy();
      expect(String(container.props.className ?? '')).toContain(statusToken.bgClassName);

      await unmount();
    }
  });
});
