import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEO from '@/components/SEO';

const lastUpdated = 'October 2026';

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <SEO title="Privacy Policy" description="Privacy information for Daniyal Asif's portfolio website, including contact form messages, public portfolio content, and visitor data." path="/privacy" />
    <Navbar />
    <main className="pt-8 pb-16">
      <section className="container mx-auto px-6 py-16 max-w-3xl">
        <h1 className="text-4xl font-display font-bold mb-3">Privacy Policy</h1>
        <p className="text-muted-foreground text-sm mb-10">Last updated: {lastUpdated}</p>

        <div className="space-y-8 text-muted-foreground leading-relaxed">
          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">1. Who this policy covers</h2>
            <p>
              This is the personal portfolio website of Daniyal Asif, a MERN Stack Developer based in Islamabad,
              Pakistan. This policy explains what information this website collects, why, and what happens to it.
              If you have questions, contact me at danyalasif.dev@gmail.com.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">2. Information the website collects</h2>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong className="text-foreground">Contact form:</strong> when you send a message through the contact
                page, the name, email, subject, message and any attachment you include are delivered to my email inbox
                through an email delivery service. This information is used only to reply to you.
              </li>
              <li>
                <strong className="text-foreground">Public content:</strong> projects, skills and images shown on this
                website are stored in a hosted database and are visible to everyone. They contain no personal data
                about visitors.
              </li>
              <li>
                <strong className="text-foreground">Optional analytics:</strong> only after you allow analytics,
                this website may load Google Tag Manager (and Google Analytics tags configured in its container),
                Vercel Analytics, and Microsoft Clarity if a Clarity project has been configured. These tools may
                receive page views, page and section names, scroll milestones, project interactions, outbound-link
                categories, and generic contact or feedback form outcomes. Analytics events do not include form
                contents, visitor names, email addresses, attachment names, or attachment data.
              </li>
              <li>
                <strong className="text-foreground">Approximate location:</strong> Google Analytics may report
                approximate country and city based on information processed by Google. This website does not send
                precise location or raw IP addresses as custom event data, and it does not exclude visitors based on
                country or city. Location reports can be approximate and are not a way to identify you.
              </li>
            </ul>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">3. Attachments</h2>
            <p>
              Files you attach through the contact form are forwarded with your message. Please do not send sensitive
              documents (identity cards, financial records or similar) through the form.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">4. Cookies and local storage</h2>
            <p>
              Your analytics choice is stored in this browser so it is remembered on later visits. Optional analytics
              scripts are not loaded until you allow them. Once enabled, the analytics providers may use cookies or
              similar technologies according to their own settings and policies. You can reject analytics or change
              your choice at any time using “Privacy settings” in the footer. The theme and internal-traffic label
              are also stored locally; the internal label is only used to tag reports and does not exclude traffic.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">5. External links</h2>
            <p>
              This website links to my GitHub and LinkedIn profiles. Those sites have their own privacy policies and I
              am not responsible for how they handle your data.
            </p>
          </div>

          <div>
            <h2 className="text-xl font-display font-semibold text-foreground mb-3">6. Your choices</h2>
            <p>
              You can reject optional analytics without affecting the website’s main features, and you can change your
              analytics choice at any time using “Privacy settings” in the footer. If you have emailed me and want
              your message or attachment deleted, send a request to danyalasif.dev@gmail.com and I will remove it.
            </p>
          </div>
        </div>
      </section>
    </main>
    <Footer />
  </div>
);

export default Privacy;
