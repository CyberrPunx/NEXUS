import './Button.css';

export default function Button({
  children,
  type = 'button',
  fullWidth = false,
  loading = false,
  disabled = false,
  ...props
}) {
  const classes = ['btn', fullWidth && 'btn--full'].filter(Boolean).join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {children}
    </button>
  );
}