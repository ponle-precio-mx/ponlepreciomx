interface Props {
  emailVerified?: boolean;
  phoneVerified?: boolean;
}

export function TrustBadges({ emailVerified, phoneVerified }: Props) {
  if (!emailVerified && !phoneVerified) return null;

  return (
    <div className="trust-badges" aria-label="Verificaciones del usuario">
      {emailVerified && (
        <div className="trust-badge verified">
          <span className="trust-badge-icon" aria-hidden="true">✉</span>
          <span>Correo confirmado</span>
        </div>
      )}
      {phoneVerified && (
        <div className="trust-badge verified">
          <span className="trust-badge-icon" aria-hidden="true">☎</span>
          <span>Telefono confirmado</span>
        </div>
      )}
    </div>
  );
}
