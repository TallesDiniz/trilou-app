export type TabRouteName = 'index' | 'biblioteca' | 'adicionar' | 'resumo' | 'perfil';

export type TabIconName = 'Home' | 'Library' | 'Plus' | 'BarChart3' | 'User';

export interface NavTabConfig {
  readonly name: TabRouteName;
  readonly label: string;
  readonly accessibilityLabel: string;
  readonly iconName: TabIconName;
  readonly featured?: boolean;
}

/**
 * 5 abas principais da navegação do Trilou (docs/telas.md e Stitch DESIGN.md).
 * A aba central "Adicionar" recebe destaque em pílula âmbar com ícone marinho.
 */
export const NAV_TABS: readonly NavTabConfig[] = [
  {
    name: 'index',
    label: 'Início',
    accessibilityLabel: 'Início',
    iconName: 'Home',
  },
  {
    name: 'biblioteca',
    label: 'Biblioteca',
    accessibilityLabel: 'Biblioteca',
    iconName: 'Library',
  },
  {
    name: 'adicionar',
    label: 'Adicionar',
    accessibilityLabel: 'Adicionar item',
    iconName: 'Plus',
    featured: true,
  },
  {
    name: 'resumo',
    label: 'Resumo',
    accessibilityLabel: 'Resumo',
    iconName: 'BarChart3',
  },
  {
    name: 'perfil',
    label: 'Perfil',
    accessibilityLabel: 'Perfil',
    iconName: 'User',
  },
] as const;

export function getTabConfig(routeName: string): NavTabConfig | undefined {
  return NAV_TABS.find((tab) => tab.name === routeName);
}
