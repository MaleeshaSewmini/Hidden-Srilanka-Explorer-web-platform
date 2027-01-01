import { ChevronDown } from "lucide-react";

const FAQ_ITEMS = [
  {
    question: "When is the best time to visit Sri Lanka?",
    answer:
      "It depends on where you want to go. The southwest coast is generally best from December to March, while the east coast is often best from April to September. The hill country and Cultural Triangle can be visited year-round.",
  },
  {
    question: "Do I need a visa to visit Sri Lanka?",
    answer:
      "Entry requirements depend on your nationality and can change. Check the official Sri Lankan immigration website before booking or travelling.",
  },
  {
    question: "What currency is used in Sri Lanka?",
    answer:
      "Sri Lanka uses the Sri Lankan rupee (LKR). Cards are accepted in many hotels and larger businesses, but carrying some cash is useful for local shops and transport.",
  },
  {
    question: "How can I get around the island?",
    answer:
      "Trains, buses, taxis and tuk-tuks are common options. Travel times can be longer than distances suggest, especially on hill-country roads, so allow extra time in your itinerary.",
  },
  {
    question: "Can I save places while planning my trip?",
    answer:
      "Yes. Explore places on Hidden Lanka Explorer and add destinations to your trip. Sign in to keep your selected places saved to your account.",
  },
];

export default function FAQSection() {
  return (
    <section
      id="faq"
      className="section-padding bg-[white]"
      aria-labelledby="faq-heading"
    >
      <div className="container-main">
        <div className="mx-auto max-w-3xl">
          <p className="mb-3 text-base font-semibold uppercase tracking-[0.16em] text-[black]">
            Helpful to Know
          </p>
          <h2
            id="faq-heading"
            className="font-display text-4xl font-semibold leading-tight text-[black] md:text-5xl"
          >
            Frequently Asked Questions
          </h2>
          <p className="mt-4 max-w-3xl text-lg leading-7 text-[black]">
            A few quick answers to help you plan your Sri Lanka Adventure.
          </p>

          <div className="mt-8 divide-y divide-[#0b2417]/10 border-y border-[#0b2417]/10">
            {FAQ_ITEMS.map(({ question, answer }) => (
              <details key={question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-left text-lg font-semibold text-[#17231c] marker:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#42795d] [&::-webkit-details-marker]:hidden">
                  {question}
                  <ChevronDown
                    aria-hidden="true"
                    size={20}
                    className="shrink-0 text-[#a77a2f] transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-4 max-w-2xl pr-8 text-[18px] leading-7 text-[dark-gray]">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
