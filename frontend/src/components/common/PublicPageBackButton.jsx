import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function PublicPageBackButton() {
  const navigate = useNavigate();

  const goBack = () => {
    if (typeof window !== 'undefined' && Number.isInteger(window.history.state?.idx) && window.history.state.idx > 0) {
      navigate(-1);
      return;
    }
    navigate('/');
  };

  return (
    <button
      type="button"
      onClick={goBack}
      aria-label="Go back"
      title="Go back"
      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border/70 bg-background/90 text-foreground shadow-sm transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <ArrowLeft className="h-5 w-5" />
    </button>
  );
}
