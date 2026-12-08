import { useGoogleOneTapLogin } from '@react-oauth/google'

/**
 * Isolated so `@react-oauth/google` is not part of the entry bundle: this
 * module is dynamically imported only after GoogleOneTapPrompt arms (signed
 * out, within caps, healthy connection).
 */
interface Props {
  clientId: string
  onSuccess: (credential?: string) => void
  onError: () => void
}

function OneTapInner({ onSuccess, onError }: { onSuccess: Props['onSuccess']; onError: Props['onError'] }) {
  useGoogleOneTapLogin({
    onSuccess: (credentialResponse) => onSuccess(credentialResponse?.credential),
    onError,
    cancel_on_tap_outside: false,
  })
  return null
}

/**
 * The GIS provider is mounted once at the app root (GoogleProvider), so this
 * component only arms the prompt. The clientId prop stays for the caller's
 * readiness check.
 */
export default function GoogleOneTapLazy({ clientId: _clientId, onSuccess, onError }: Props) {
  return <OneTapInner onSuccess={onSuccess} onError={onError} />
}
