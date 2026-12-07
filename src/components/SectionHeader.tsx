import { motion, useReducedMotion } from 'framer-motion';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  as?: 'h1' | 'h2';
  className?: string;
  hideFeedbackOnView?: boolean;
}

const SectionHeader = ({ title, subtitle, as = 'h2', className = '', hideFeedbackOnView = false }: SectionHeaderProps) => {
  const Heading = as;
  const prefersReducedMotion = useReducedMotion();
  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.6 }}
      viewport={{ once: true }}
      className={`text-center mb-16 ${className}`}
      data-feedback-hide={hideFeedbackOnView ? '' : undefined}
    >
      <Heading className="text-4xl md:text-5xl font-display font-bold mb-4">
        <span className="gradient-text">{title}</span>
      </Heading>
      {subtitle && (
        <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
          {subtitle}
        </p>
      )}
    </motion.div>
  );
};

export default SectionHeader;
