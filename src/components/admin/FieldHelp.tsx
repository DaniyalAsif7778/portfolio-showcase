import { Info } from 'lucide-react';

type FieldHelpProps = {
  label: string;
  description: string;
};

const FieldHelp = ({ label, description }: FieldHelpProps) => (
  <span className="admin-field-help group" tabIndex={0} title={description} aria-label={`${label} help`}>
    <Info size={14} aria-hidden="true" />
    <span className="admin-field-help__tooltip" role="tooltip">{description}</span>
  </span>
);

export const FieldLabel = ({ label, description }: FieldHelpProps) => (
  <span className="admin-field-label">
    <span>{label}</span>
    <FieldHelp label={label} description={description} />
  </span>
);

export default FieldHelp;
