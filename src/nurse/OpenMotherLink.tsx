import { Navigate, useParams } from 'react-router'
import { motherPhonePath } from './motherLink'

/** `/m/:code`: her link from set-up sends her phone to her own view. Nothing to install. */
export function OpenMotherLink() {
  const { code = '' } = useParams()
  return <Navigate to={motherPhonePath(code)} replace />
}
