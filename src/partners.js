// Made-up organisations for the demo. They have descriptions instead of names and no village,
// so that none of them can be mistaken for a real business. Do not add real ones here.
// `benefits`: would gain from a local project itself, which Leader requires of a partner.
// `skills`: the competences Jordbruksverket asks for in an innovation group.
(function () {
  const p = (o) => ({ location: 'are', skills: [], benefits: true, madeUp: true, ...o });
  globalThis.DEMO_PARTNERS = [
    p({ id: 'village', title: 'Village association with a community hall', type: 'association', sector: 'culture', needs: ['community', 'premises', 'event'], brings: 'A hall, volunteers and an organisation number', wants: 'More people using the hall all year' }),
    p({ id: 'farm', title: 'Vegetable farm', type: 'company', sector: 'farming', needs: ['development', 'research', 'equipment', 'event'], skills: ['farmfood'], brings: 'Local produce and land for trials', wants: 'Steady buyers and a longer season' }),
    p({ id: 'hostel', title: 'Hostel outside the resort', type: 'company', sector: 'tourism', needs: ['event', 'development', 'marketing', 'community'], brings: 'Beds, guests and booking experience', wants: 'Reasons for guests to come in spring and autumn' }),
    p({ id: 'adviser', title: 'Farm and food adviser', type: 'company', sector: 'tech', needs: ['development', 'research'], skills: ['advice'], benefits: false, brings: 'Advice and experience of running projects', wants: 'Practical trials with food businesses' }),
    p({ id: 'research', title: 'Food research group', type: 'public', sector: 'tech', needs: ['research', 'development'], skills: ['research'], benefits: false, brings: 'Testing, methods and documentation', wants: 'Businesses that can try new methods' }),
    p({ id: 'bakery', title: 'Small bakery', type: 'company', sector: 'foodmaking', needs: ['development', 'premises', 'marketing', 'event'], skills: ['farmfood'], brings: 'Production skills and a customer base', wants: 'A shared kitchen or place to sell' }),
    p({ id: 'crafts', title: 'Craft workshop', type: 'company', sector: 'craft', needs: ['premises', 'event', 'development'], brings: 'Courses and products', wants: 'A shared workshop or showroom' }),
    p({ id: 'sports', title: 'Sports association', type: 'association', sector: 'culture', needs: ['community', 'event'], brings: 'Volunteers, young people and event experience', wants: 'Activities outside the ski season' }),
    p({ id: 'shop', title: 'Village shop', type: 'company', sector: 'grocery', needs: ['community', 'premises', 'development'], brings: 'A daily meeting place and local sales', wants: 'More local goods and more visitors' }),
  ];
})();
