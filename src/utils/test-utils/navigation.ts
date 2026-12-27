/** Shared mock navigation prop for screen tests. */
export interface MockNavigation {
  navigate: jest.Mock;
  push: jest.Mock;
  replace: jest.Mock;
  goBack: jest.Mock;
  canGoBack: jest.Mock;
  reset: jest.Mock;
  popTo: jest.Mock;
  setOptions: jest.Mock;
  addListener: jest.Mock;
  dispatch: jest.Mock;
  isFocused: jest.Mock;
}

export function createMockNavigation(canGoBack = true): MockNavigation {
  return {
    navigate: jest.fn(),
    push: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => canGoBack),
    reset: jest.fn(),
    popTo: jest.fn(),
    setOptions: jest.fn(),
    addListener: jest.fn(() => jest.fn()),
    dispatch: jest.fn(),
    isFocused: jest.fn(() => true),
  };
}

export function createMockRoute<Params>(name: string, params?: Params) {
  return { key: `${name}-test`, name, params };
}
