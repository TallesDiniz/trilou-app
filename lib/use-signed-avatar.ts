import { useEffect, useState } from 'react';

import { createSignedAvatarUrl } from './profile';
import { subscribeSocialChanged } from './social';

/**
 * Resolve e mantém atualizada a URL assinada do avatar do usuário autenticado,
 * aproveitando o cache em memória de `createSignedAvatarUrl` e revalidando
 * quando `notifySocialChanged()` dispara após salvar o perfil.
 */
export function useSignedAvatarUrl(
  avatarPath: string | null | undefined
): string | null {
  const [signedState, setSignedState] = useState<{
    readonly path: string | null;
    readonly url: string | null;
  }>({ path: null, url: null });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    return subscribeSocialChanged(() => {
      setNonce((prev) => prev + 1);
    });
  }, []);

  useEffect(() => {
    let active = true;
    if (!avatarPath) {
      return;
    }
    void createSignedAvatarUrl(avatarPath).then((url) => {
      if (!active) return;
      setSignedState({ path: avatarPath, url });
    });
    return () => {
      active = false;
    };
  }, [avatarPath, nonce]);

  return avatarPath && signedState.path === avatarPath ? signedState.url : null;
}
