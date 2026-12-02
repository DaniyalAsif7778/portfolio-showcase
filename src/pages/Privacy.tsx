import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEO from '@/components/SEO';

const lastUpdated = 'December 2026';

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <SEO title="Privacy Policy" description="A clear explanation of information sent through the contact form and website analytics." path="/privacy" />
    <Navbar />
    <main className="pt-8 pb-16">
      <section className="container mx-auto px-6 py-16 max-w-3xl">
        <h1 className="text-4xl font-display font-bold mb-3">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm mb-10">Last updated: {lastUpdated}</p>

        <div className="space-y-8 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">1. About this site</h2>
            <p>
              This is my portfolio website. This page explains what happens when you send a message or allow
              analytics. If you have questions, email danyalasif.dev@gmail.com.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">2. Information you share</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong className="text-foreground">Contact form:</strong> if you send a message, your name, email,
                subject, message, and any attachment are sent to me through an email delivery service so I can
                respond. Please do not include sensitive documents.
              </li>
              <li>
                <strong className="text-foreground">Portfolio content:</strong> project details, skills, and images
                on this site are published for anyone to view.
              </li>
              <li>
                <strong className="text-foreground">Analytics:</strong> if you allow it, the site
                records general activity such as pages and projects viewed, links selected, and whether a contact or
                feedback form was completed. It does not include your name, email, message, or attachment details in
                these activity reports.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">3. Your choices</h2>
            <p>
              You can use the site without allowing analytics. Choose “Keep off” to decline, or change your choice
              later using “Privacy settings” in the footer. If you have sent me a message and want it removed, email
              me at danyalasif.dev@gmail.com.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">4. Other websites</h2>
            <p>
              Links to other websites, such as GitHub and LinkedIn, are covered by those websites’ own privacy
              policies.
            </p>
          </div>
        </div>
      </section>
    </main>
    <Footer />
  </div>
);

export default Privacy;
