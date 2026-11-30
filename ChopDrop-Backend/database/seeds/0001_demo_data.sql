insert into users (id, email, role, status, email_verified_at)
values
  ('90000000-0000-4000-8000-000000000001', 'superadmin@chopdrop.test', 'SUPER_ADMIN', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000001', 'amina.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000002', 'patrick.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000003', 'clarisse.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000004', 'junior.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000005', 'esther.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000006', 'daniel.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000007', 'nora.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000008', 'simon.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000009', 'mireille.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('c0000000-0000-4000-8000-000000000010', 'georges.customer@chopdrop.test', 'CUSTOMER', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000001', 'mamarose.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000002', 'soya.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000003', 'greenbowl.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000004', 'bonamoussadi.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000005', 'bueamountain.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000006', 'akwafoods.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000007', 'yaoundespice.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000008', 'bamendachop.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000009', 'bafoussamfamily.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now()),
  ('a0000000-0000-4000-8000-000000000010', 'garouarice.vendor@chopdrop.test', 'VENDOR', 'ACTIVE', now())
on conflict (email) do nothing;

insert into customer_profiles (id, user_id, first_name, last_name, full_name, phone)
values
  ('c1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'Amina', 'Njoya', 'Amina Njoya', '+237650000001'),
  ('c1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'Patrick', 'Mbarga', 'Patrick Mbarga', '+237650000002'),
  ('c1000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000003', 'Clarisse', 'Eboa', 'Clarisse Eboa', '+237650000003'),
  ('c1000000-0000-4000-8000-000000000004', 'c0000000-0000-4000-8000-000000000004', 'Junior', 'Talla', 'Junior Talla', '+237650000004'),
  ('c1000000-0000-4000-8000-000000000005', 'c0000000-0000-4000-8000-000000000005', 'Esther', 'Muna', 'Esther Muna', '+237650000005'),
  ('c1000000-0000-4000-8000-000000000006', 'c0000000-0000-4000-8000-000000000006', 'Daniel', 'Fotso', 'Daniel Fotso', '+237650000006'),
  ('c1000000-0000-4000-8000-000000000007', 'c0000000-0000-4000-8000-000000000007', 'Nora', 'Bih', 'Nora Bih', '+237650000007'),
  ('c1000000-0000-4000-8000-000000000008', 'c0000000-0000-4000-8000-000000000008', 'Simon', 'Abanda', 'Simon Abanda', '+237650000008'),
  ('c1000000-0000-4000-8000-000000000009', 'c0000000-0000-4000-8000-000000000009', 'Mireille', 'Ngono', 'Mireille Ngono', '+237650000009'),
  ('c1000000-0000-4000-8000-000000000010', 'c0000000-0000-4000-8000-000000000010', 'Georges', 'Kome', 'Georges Kome', '+237650000010')
on conflict (user_id) do nothing;

insert into vendor_profiles (user_id, status, business_name, contact_name, phone, application_note, reviewed_by_user_id, reviewed_at)
values
  ('a0000000-0000-4000-8000-000000000001', 'APPROVED', 'Mama Rose Kitchen Group', 'Rose Manga', '+237670100001', 'Demo vendor approved for Douala traditional meals.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000002', 'APPROVED', 'Soya Palace Foods', 'Ibrahim Oumarou', '+237670100002', 'Demo vendor approved for grill service.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000003', 'APPROVED', 'Green Bowl Cameroon', 'Linda Fomum', '+237670100003', 'Demo vendor approved for healthier bowls.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000004', 'APPROVED', 'Bonamoussadi Grill House', 'Marc Etame', '+237670100004', 'Demo vendor approved for barbecue.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000005', 'APPROVED', 'Buea Mountain Kitchen Ltd', 'Nelly Mokake', '+237670100005', 'Demo vendor approved for Buea meals.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000006', 'APPROVED', 'Akwa Traditional Foods', 'Brenda Ndedi', '+237670100006', 'Demo vendor approved for Akwa local dishes.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000007', 'APPROVED', 'Yaounde Spice Table', 'Serge Mballa', '+237670100007', 'Demo vendor approved for Yaounde specials.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000008', 'APPROVED', 'Bamenda Chop House', 'Agnes Njong', '+237670100008', 'Demo vendor approved for North West dishes.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000009', 'APPROVED', 'Bafoussam Family Pot', 'Therese Kenfack', '+237670100009', 'Demo vendor approved for West region meals.', '90000000-0000-4000-8000-000000000001', now()),
  ('a0000000-0000-4000-8000-000000000010', 'PENDING', 'Garoua Rice Corner', 'Moussa Bello', '+237670100010', 'Demo pending vendor for approval workflow.', null, null)
on conflict (user_id) do nothing;

insert into restaurants (
  vendor_profile_id,
  name,
  slug,
  description,
  cuisine_type,
  city,
  area,
  address_text,
  phone,
  hero_image_url,
  platform_status,
  operational_status,
  estimated_min_minutes,
  estimated_max_minutes
)
values
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000001'), 'Mama Rose Kitchen', 'mama-rose-kitchen', 'Comforting Cameroonian classics prepared for family-style ordering.', 'Traditional', 'Douala', 'Bonamoussadi', 'Rue des Ecoles, Bonamoussadi', '+237670200001', 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d', 'APPROVED', 'OPEN', 25, 35),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000002'), 'Soya Palace', 'soya-palace', 'Charcoal-grilled skewers, plantains, and spicy sides.', 'Grills', 'Douala', 'Akwa', 'Avenue Ahmadou Ahidjo, Akwa', '+237670200002', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1', 'APPROVED', 'OPEN', 20, 30),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000003'), 'Green Bowl Cameroon', 'green-bowl-cameroon', 'Fresh bowls with local greens, beans, grains, and grilled proteins.', 'Healthy', 'Buea', 'South West', 'Molyko Main Road', '+237670200003', 'https://images.unsplash.com/photo-1540420773420-3366772f4999', 'APPROVED', 'OPEN', 25, 40),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000004'), 'Bonamoussadi Grill', 'bonamoussadi-grill', 'Neighbourhood grill service with barbecue fish, chicken, and baton.', 'Barbecue', 'Douala', 'Bonamoussadi', 'Carrefour Maetur, Bonamoussadi', '+237670200004', 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd', 'APPROVED', 'OPEN', 20, 30),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000005'), 'Buea Mountain Kitchen', 'buea-mountain-kitchen', 'South West favorites from eru to pepper soup.', 'Traditional', 'Buea', 'Molyko', 'Molyko Checkpoint', '+237670200005', 'https://images.unsplash.com/photo-1504674900247-0877df9cc836', 'APPROVED', 'OPEN', 30, 45),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000006'), 'Akwa Traditional Foods', 'akwa-traditional-foods', 'Local Douala dishes with generous portions and quick pickup.', 'Traditional', 'Douala', 'Akwa', 'Rue Joss, Akwa', '+237670200006', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd', 'APPROVED', 'OPEN', 20, 30),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000007'), 'Yaounde Spice Table', 'yaounde-spice-table', 'Capital city stews, rice dishes, and grilled chicken.', 'African', 'Yaounde', 'Bastos', 'Avenue Winston Churchill, Bastos', '+237670200007', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38', 'APPROVED', 'CLOSED', 30, 45),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000008'), 'Bamenda Chop House', 'bamenda-chop-house', 'North West comfort plates and weekend specials.', 'Traditional', 'Bamenda', 'Commercial Avenue', 'Commercial Avenue, Bamenda', '+237670200008', 'https://images.unsplash.com/photo-1543352634-a1c51d9f1fa7', 'APPROVED', 'OPEN', 35, 50),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000009'), 'Bafoussam Family Pot', 'bafoussam-family-pot', 'West region meals, soups, and shared platters.', 'Traditional', 'Bafoussam', 'Djeleng', 'Marche Djeleng, Bafoussam', '+237670200009', 'https://images.unsplash.com/photo-1567620832903-9fc6debc209f', 'APPROVED', 'OPEN', 30, 45),
  ((select id from vendor_profiles where user_id = 'a0000000-0000-4000-8000-000000000010'), 'Garoua Rice Corner', 'garoua-rice-corner', 'Northern rice plates and grilled sides pending platform approval.', 'Rice Dishes', 'Garoua', 'Plateau', 'Plateau Central, Garoua', '+237670200010', 'https://images.unsplash.com/photo-1512058564366-18510be2db19', 'PENDING_REVIEW', 'CLOSED', 30, 45)
on conflict (slug) do nothing;

insert into addresses (customer_profile_id, label, city, area, street_address, landmark, phone, delivery_instructions, is_default)
values
  ('c1000000-0000-4000-8000-000000000001', 'Home', 'Douala', 'Bonamoussadi', 'Rue 1.842 near Denver', 'Near pharmacy', '+237650000001', 'Call before arrival.', true),
  ('c1000000-0000-4000-8000-000000000002', 'Office', 'Douala', 'Akwa', 'Avenue King Akwa', 'Opposite bank', '+237650000002', 'Reception can receive order.', true),
  ('c1000000-0000-4000-8000-000000000003', 'Home', 'Yaounde', 'Bastos', 'Rue Ambassade', 'Blue gate', '+237650000003', 'Use side entrance.', true),
  ('c1000000-0000-4000-8000-000000000004', 'Campus', 'Buea', 'Molyko', 'Molyko student area', 'Near bookshop', '+237650000004', null, true),
  ('c1000000-0000-4000-8000-000000000005', 'Home', 'Bamenda', 'Commercial Avenue', 'Up Station Road', 'After junction', '+237650000005', null, true),
  ('c1000000-0000-4000-8000-000000000006', 'Home', 'Bafoussam', 'Djeleng', 'Djeleng 5', 'White compound', '+237650000006', 'Leave at guard post if unreachable.', true)
on conflict do nothing;

insert into menu_categories (restaurant_id, name, slug, sort_order)
select r.id, category.name, category.slug, category.sort_order
from restaurants r
cross join (
  values
    ('Traditional', 'traditional', 10),
    ('Grills', 'grills', 20),
    ('Soups', 'soups', 30),
    ('Rice Dishes', 'rice-dishes', 40),
    ('Street Food', 'street-food', 50),
    ('Drinks', 'drinks', 60),
    ('Breakfast', 'breakfast', 70),
    ('Healthy Meals', 'healthy-meals', 80)
) as category(name, slug, sort_order)
where r.slug in (
  'mama-rose-kitchen',
  'soya-palace',
  'green-bowl-cameroon',
  'bonamoussadi-grill',
  'buea-mountain-kitchen',
  'akwa-traditional-foods',
  'yaounde-spice-table',
  'bamenda-chop-house',
  'bafoussam-family-pot',
  'garoua-rice-corner'
)
on conflict (restaurant_id, slug) do nothing;

insert into menu_items (
  restaurant_id,
  category_id,
  name,
  slug,
  description,
  price_xaf,
  image_url,
  is_available,
  is_active
)
select
  r.id,
  c.id,
  item.name,
  item.slug,
  item.description,
  item.price_xaf,
  item.image_url,
  item.is_available,
  item.is_active
from (
  values
    ('mama-rose-kitchen', 'traditional', 'Ndole with Plantain', 'ndole-with-plantain', 'Bitterleaf stew with groundnuts and ripe plantain.', 2500, 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d', true, true),
    ('mama-rose-kitchen', 'soups', 'Achu with Yellow Soup', 'achu-with-yellow-soup', 'Pounded cocoyam served with rich yellow soup.', 2200, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('mama-rose-kitchen', 'rice-dishes', 'Jollof Rice and Chicken', 'jollof-rice-and-chicken', 'Spiced tomato rice with grilled chicken.', 2700, 'https://images.unsplash.com/photo-1512058564366-18510be2db19', true, true),
    ('mama-rose-kitchen', 'street-food', 'Puff Puff and Beans', 'puff-puff-and-beans', 'Sweet puff puff served with savoury beans.', 1200, 'https://images.unsplash.com/photo-1606756790138-261d2b21cd75', true, true),
    ('mama-rose-kitchen', 'drinks', 'Folere Juice', 'folere-juice', 'Chilled hibiscus drink with ginger.', 700, 'https://images.unsplash.com/photo-1544145945-f90425340c7e', true, true),
    ('soya-palace', 'grills', 'Beef Soya Skewers', 'beef-soya-skewers', 'Peppered charcoal-grilled beef skewers.', 1800, 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1', true, true),
    ('soya-palace', 'grills', 'Chicken Soya Plate', 'chicken-soya-plate', 'Spicy grilled chicken pieces with onions.', 2500, 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd', true, true),
    ('soya-palace', 'street-food', 'Roasted Plantain and Groundnuts', 'roasted-plantain-and-groundnuts', 'Street-style roasted plantain with groundnuts.', 1000, 'https://images.unsplash.com/photo-1603052875302-d376b7c0638a', true, true),
    ('soya-palace', 'rice-dishes', 'Fried Rice with Soya', 'fried-rice-with-soya', 'Vegetable fried rice topped with beef soya.', 2400, 'https://images.unsplash.com/photo-1603133872878-684f208fb84b', true, true),
    ('soya-palace', 'drinks', 'Ginger Pineapple Juice', 'ginger-pineapple-juice', 'Fresh pineapple juice with ginger.', 800, 'https://images.unsplash.com/photo-1589733955941-5eeaf752f6dd', true, true),
    ('green-bowl-cameroon', 'healthy-meals', 'Avocado Bean Bowl', 'avocado-bean-bowl', 'Beans, avocado, tomato, corn, and greens.', 2300, 'https://images.unsplash.com/photo-1540420773420-3366772f4999', true, true),
    ('green-bowl-cameroon', 'healthy-meals', 'Grilled Fish Salad', 'grilled-fish-salad', 'Grilled fish over crunchy garden salad.', 3000, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd', true, true),
    ('green-bowl-cameroon', 'breakfast', 'Pap and Akara Bowl', 'pap-and-akara-bowl', 'Corn pap served with akara and fruit.', 1600, 'https://images.unsplash.com/photo-1494390248081-4e521a5940db', true, true),
    ('green-bowl-cameroon', 'rice-dishes', 'Brown Rice Veggie Plate', 'brown-rice-veggie-plate', 'Brown rice with vegetables and grilled chicken.', 2600, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd', true, true),
    ('green-bowl-cameroon', 'drinks', 'Baobab Smoothie', 'baobab-smoothie', 'Creamy baobab smoothie with banana.', 1200, 'https://images.unsplash.com/photo-1502741224143-90386d7f8c82', true, true),
    ('bonamoussadi-grill', 'grills', 'Grilled Tilapia', 'grilled-tilapia', 'Whole tilapia grilled with pepper sauce.', 3200, 'https://images.unsplash.com/photo-1544943910-4c1dc44aab44', true, true),
    ('bonamoussadi-grill', 'grills', 'Barbecue Chicken', 'barbecue-chicken', 'Smoky chicken with house marinade.', 2800, 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b', true, true),
    ('bonamoussadi-grill', 'traditional', 'Baton de Manioc with Fish', 'baton-de-manioc-with-fish', 'Cassava baton with spicy fish sauce.', 2600, 'https://images.unsplash.com/photo-1504674900247-0877df9cc836', true, true),
    ('bonamoussadi-grill', 'street-food', 'Spicy Gizzard Plate', 'spicy-gizzard-plate', 'Peppered gizzards with plantain chips.', 2200, 'https://images.unsplash.com/photo-1559847844-5315695dadae', false, true),
    ('bonamoussadi-grill', 'drinks', 'Lemon Ginger Cooler', 'lemon-ginger-cooler', 'Cold lemon and ginger cooler.', 700, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd', true, true),
    ('buea-mountain-kitchen', 'traditional', 'Eru and Waterfufu', 'eru-and-waterfufu', 'Classic eru with waterfufu and smoked fish.', 2800, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('buea-mountain-kitchen', 'soups', 'Pepper Soup Goat', 'pepper-soup-goat', 'Goat pepper soup with local spices.', 3000, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('buea-mountain-kitchen', 'breakfast', 'Beans and Fried Plantain', 'beans-and-fried-plantain', 'Stewed beans with ripe fried plantain.', 1700, 'https://images.unsplash.com/photo-1606756790138-261d2b21cd75', true, true),
    ('buea-mountain-kitchen', 'grills', 'Mountain Chicken Grill', 'mountain-chicken-grill', 'Grilled chicken served with pepper relish.', 2700, 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd', true, true),
    ('buea-mountain-kitchen', 'drinks', 'Fresh Lime Juice', 'fresh-lime-juice', 'Fresh lime juice served cold.', 600, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd', true, true),
    ('akwa-traditional-foods', 'traditional', 'Koki Corn with Plantain', 'koki-corn-with-plantain', 'Steamed koki corn with boiled plantain.', 2000, 'https://images.unsplash.com/photo-1504674900247-0877df9cc836', true, true),
    ('akwa-traditional-foods', 'soups', 'Okra Soup and Garri', 'okra-soup-and-garri', 'Okra soup served with garri.', 2400, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('akwa-traditional-foods', 'rice-dishes', 'Tomato Rice with Fish', 'tomato-rice-with-fish', 'Tomato rice with fried fish.', 2500, 'https://images.unsplash.com/photo-1512058564366-18510be2db19', true, true),
    ('akwa-traditional-foods', 'street-food', 'Accra Banana', 'accra-banana', 'Banana fritters with pepper sauce.', 1000, 'https://images.unsplash.com/photo-1606756790138-261d2b21cd75', true, true),
    ('akwa-traditional-foods', 'drinks', 'Tamarind Juice', 'tamarind-juice', 'Sweet tamarind juice.', 700, 'https://images.unsplash.com/photo-1544145945-f90425340c7e', true, true),
    ('yaounde-spice-table', 'rice-dishes', 'Jollof Rice Family Plate', 'jollof-rice-family-plate', 'Large jollof rice plate for sharing.', 4500, 'https://images.unsplash.com/photo-1512058564366-18510be2db19', true, true),
    ('yaounde-spice-table', 'traditional', 'Poulet DG', 'poulet-dg', 'Chicken, plantain, vegetables, and spices.', 3500, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38', true, true),
    ('yaounde-spice-table', 'soups', 'Egusi Soup and Fufu', 'egusi-soup-and-fufu', 'Egusi soup served with fufu.', 2800, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('yaounde-spice-table', 'grills', 'Spiced Chicken Brochettes', 'spiced-chicken-brochettes', 'Chicken brochettes with onion salad.', 2200, 'https://images.unsplash.com/photo-1529193591184-b1d58069ecdd', true, true),
    ('yaounde-spice-table', 'drinks', 'Mint Folere', 'mint-folere', 'Folere juice with mint.', 800, 'https://images.unsplash.com/photo-1544145945-f90425340c7e', true, true),
    ('bamenda-chop-house', 'traditional', 'Corn Fufu and Njama Njama', 'corn-fufu-and-njama-njama', 'Corn fufu with huckleberry greens.', 2300, 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd', true, true),
    ('bamenda-chop-house', 'traditional', 'Achu and Meat', 'achu-and-meat', 'Achu with yellow soup and beef.', 2800, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('bamenda-chop-house', 'breakfast', 'Tea and Puff Puff', 'tea-and-puff-puff', 'Hot tea served with puff puff.', 1000, 'https://images.unsplash.com/photo-1606756790138-261d2b21cd75', true, true),
    ('bamenda-chop-house', 'soups', 'Ndole Soup Bowl', 'ndole-soup-bowl', 'Ndole bowl with boiled plantain.', 2500, 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d', true, true),
    ('bamenda-chop-house', 'drinks', 'Fresh Ginger Drink', 'fresh-ginger-drink', 'Ginger drink served chilled.', 700, 'https://images.unsplash.com/photo-1589733955941-5eeaf752f6dd', true, true),
    ('bafoussam-family-pot', 'traditional', 'Nkui and Corn Fufu', 'nkui-and-corn-fufu', 'West region nkui served with corn fufu.', 2600, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('bafoussam-family-pot', 'soups', 'Kondre with Beef', 'kondre-with-beef', 'Plantain kondre cooked with beef.', 3000, 'https://images.unsplash.com/photo-1504674900247-0877df9cc836', true, true),
    ('bafoussam-family-pot', 'rice-dishes', 'Vegetable Rice Plate', 'vegetable-rice-plate', 'Rice with vegetables and chicken.', 2400, 'https://images.unsplash.com/photo-1603133872878-684f208fb84b', true, true),
    ('bafoussam-family-pot', 'street-food', 'Bean Beignets', 'bean-beignets', 'Small beignets with spicy beans.', 1100, 'https://images.unsplash.com/photo-1606756790138-261d2b21cd75', true, true),
    ('bafoussam-family-pot', 'drinks', 'Pineapple Juice', 'pineapple-juice', 'Fresh pineapple juice.', 800, 'https://images.unsplash.com/photo-1589733955941-5eeaf752f6dd', true, true),
    ('garoua-rice-corner', 'rice-dishes', 'Northern Rice and Beef', 'northern-rice-and-beef', 'Seasoned rice served with beef stew.', 2600, 'https://images.unsplash.com/photo-1512058564366-18510be2db19', true, true),
    ('garoua-rice-corner', 'grills', 'Grilled Beef Plate', 'grilled-beef-plate', 'Grilled beef with onions and pepper.', 2800, 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1', true, true),
    ('garoua-rice-corner', 'soups', 'Light Pepper Soup', 'light-pepper-soup', 'Light pepper soup with beef.', 2200, 'https://images.unsplash.com/photo-1547592180-85f173990554', true, true),
    ('garoua-rice-corner', 'street-food', 'Spiced Fried Yam', 'spiced-fried-yam', 'Fried yam with pepper sauce.', 1200, 'https://images.unsplash.com/photo-1543352634-a1c51d9f1fa7', true, true),
    ('garoua-rice-corner', 'drinks', 'Zobo Cooler', 'zobo-cooler', 'Chilled hibiscus zobo drink.', 700, 'https://images.unsplash.com/photo-1544145945-f90425340c7e', true, true)
) as item(restaurant_slug, category_slug, name, slug, description, price_xaf, image_url, is_available, is_active)
join restaurants r on r.slug = item.restaurant_slug
join menu_categories c on c.restaurant_id = r.id and c.slug = item.category_slug
on conflict (restaurant_id, slug) do nothing;

insert into carts (customer_profile_id, restaurant_id, status)
values
  ('c1000000-0000-4000-8000-000000000001', (select id from restaurants where slug = 'mama-rose-kitchen'), 'ACTIVE'),
  ('c1000000-0000-4000-8000-000000000002', (select id from restaurants where slug = 'soya-palace'), 'ABANDONED')
on conflict do nothing;

insert into cart_items (cart_id, menu_item_id, quantity)
select c.id, mi.id, item.quantity
from (
  values
    ('c1000000-0000-4000-8000-000000000001', 'ndole-with-plantain', 1),
    ('c1000000-0000-4000-8000-000000000001', 'folere-juice', 2),
    ('c1000000-0000-4000-8000-000000000002', 'beef-soya-skewers', 2)
) as item(customer_profile_id, menu_item_slug, quantity)
join carts c on c.customer_profile_id = item.customer_profile_id::uuid and c.status in ('ACTIVE', 'ABANDONED')
join menu_items mi on mi.slug = item.menu_item_slug
where c.restaurant_id = mi.restaurant_id
on conflict (cart_id, menu_item_id) do nothing;

insert into orders (
  order_number,
  customer_profile_id,
  restaurant_id,
  fulfillment_type,
  status,
  subtotal_xaf,
  delivery_fee_xaf,
  total_xaf,
  delivery_name,
  delivery_phone,
  delivery_city,
  delivery_area,
  delivery_street_address,
  delivery_landmark,
  delivery_instructions,
  customer_note,
  placed_at,
  accepted_at,
  completed_at,
  cancelled_at,
  rejection_reason,
  cancellation_reason
)
select
  order_seed.order_number,
  order_seed.customer_profile_id::uuid,
  r.id,
  order_seed.fulfillment_type::fulfillment_type,
  order_seed.status::order_status,
  order_seed.subtotal_xaf,
  order_seed.delivery_fee_xaf,
  order_seed.total_xaf,
  order_seed.delivery_name,
  order_seed.delivery_phone,
  order_seed.delivery_city,
  order_seed.delivery_area,
  order_seed.delivery_street_address,
  order_seed.delivery_landmark,
  order_seed.delivery_instructions,
  order_seed.customer_note,
  now() - (order_seed.days_ago || ' days')::interval - interval '2 hours',
  case when order_seed.status not in ('PLACED', 'CANCELLED') then now() - (order_seed.days_ago || ' days')::interval - interval '100 minutes' end,
  case when order_seed.status = 'COMPLETED' then now() - (order_seed.days_ago || ' days')::interval - interval '30 minutes' end,
  case when order_seed.status = 'CANCELLED' then now() - (order_seed.days_ago || ' days')::interval - interval '110 minutes' end,
  order_seed.rejection_reason,
  order_seed.cancellation_reason
from (
  values
    ('CD-2048', 'c1000000-0000-4000-8000-000000000001', 'mama-rose-kitchen', 'DELIVERY', 'OUT_FOR_DELIVERY', 4700, 500, 5200, 'Amina Njoya', '+237650000001', 'Douala', 'Bonamoussadi', 'Rue 1.842 near Denver', 'Near pharmacy', 'Call before arrival.', 'Extra pepper on the side.', 0, null, null),
    ('CD-2049', 'c1000000-0000-4000-8000-000000000002', 'soya-palace', 'PICKUP', 'COMPLETED', 3600, 0, 3600, null, null, null, null, null, null, null, null, 1, null, null),
    ('CD-2050', 'c1000000-0000-4000-8000-000000000003', 'yaounde-spice-table', 'DELIVERY', 'PLACED', 3500, 700, 4200, 'Clarisse Eboa', '+237650000003', 'Yaounde', 'Bastos', 'Rue Ambassade', 'Blue gate', 'Use side entrance.', null, 0, null, null),
    ('CD-2051', 'c1000000-0000-4000-8000-000000000004', 'buea-mountain-kitchen', 'DELIVERY', 'PREPARING', 4500, 500, 5000, 'Junior Talla', '+237650000004', 'Buea', 'Molyko', 'Molyko student area', 'Near bookshop', null, null, 0, null, null),
    ('CD-2052', 'c1000000-0000-4000-8000-000000000005', 'bamenda-chop-house', 'PICKUP', 'READY_FOR_PICKUP', 3800, 0, 3800, null, null, null, null, null, null, null, 'Customer will pick up at counter.', 0, null, null),
    ('CD-2053', 'c1000000-0000-4000-8000-000000000006', 'bafoussam-family-pot', 'DELIVERY', 'DELIVERED', 4100, 500, 4600, 'Daniel Fotso', '+237650000006', 'Bafoussam', 'Djeleng', 'Djeleng 5', 'White compound', 'Leave at guard post if unreachable.', null, 1, null, null),
    ('CD-2054', 'c1000000-0000-4000-8000-000000000007', 'akwa-traditional-foods', 'DELIVERY', 'CANCELLED', 3200, 500, 3700, 'Nora Bih', '+237650000007', 'Douala', 'Akwa', 'Rue Joss', 'Beside bakery', null, null, 2, null, 'Customer cancelled while order was still placed.'),
    ('CD-2055', 'c1000000-0000-4000-8000-000000000008', 'bonamoussadi-grill', 'DELIVERY', 'REJECTED', 3200, 500, 3700, 'Simon Abanda', '+237650000008', 'Douala', 'Bonamoussadi', 'Carrefour Maetur', 'Near station', null, null, 2, 'Restaurant was temporarily out of grilled fish.', null),
    ('CD-2056', 'c1000000-0000-4000-8000-000000000009', 'green-bowl-cameroon', 'PICKUP', 'COMPLETED', 3500, 0, 3500, null, null, null, null, null, null, null, null, 3, null, null),
    ('CD-2057', 'c1000000-0000-4000-8000-000000000010', 'mama-rose-kitchen', 'DELIVERY', 'COMPLETED', 3900, 500, 4400, 'Georges Kome', '+237650000010', 'Douala', 'Bonamoussadi', 'Makepe Road', 'Green gate', null, null, 4, null, null),
    ('CD-2058', 'c1000000-0000-4000-8000-000000000001', 'soya-palace', 'DELIVERY', 'COMPLETED', 4300, 500, 4800, 'Amina Njoya', '+237650000001', 'Douala', 'Bonamoussadi', 'Rue 1.842 near Denver', 'Near pharmacy', null, null, 5, null, null),
    ('CD-2059', 'c1000000-0000-4000-8000-000000000002', 'bonamoussadi-grill', 'PICKUP', 'COMPLETED', 5400, 0, 5400, null, null, null, null, null, null, null, null, 6, null, null),
    ('CD-2060', 'c1000000-0000-4000-8000-000000000003', 'yaounde-spice-table', 'DELIVERY', 'COMPLETED', 6700, 700, 7400, 'Clarisse Eboa', '+237650000003', 'Yaounde', 'Bastos', 'Rue Ambassade', 'Blue gate', null, null, 7, null, null),
    ('CD-2061', 'c1000000-0000-4000-8000-000000000004', 'buea-mountain-kitchen', 'PICKUP', 'COMPLETED', 5300, 0, 5300, null, null, null, null, null, null, null, null, 8, null, null),
    ('CD-2062', 'c1000000-0000-4000-8000-000000000005', 'bamenda-chop-house', 'DELIVERY', 'COMPLETED', 4000, 600, 4600, 'Esther Muna', '+237650000005', 'Bamenda', 'Commercial Avenue', 'Up Station Road', 'After junction', null, null, 9, null, null),
    ('CD-2063', 'c1000000-0000-4000-8000-000000000006', 'bafoussam-family-pot', 'PICKUP', 'COMPLETED', 4500, 0, 4500, null, null, null, null, null, null, null, null, 10, null, null),
    ('CD-2064', 'c1000000-0000-4000-8000-000000000007', 'akwa-traditional-foods', 'DELIVERY', 'COMPLETED', 3400, 500, 3900, 'Nora Bih', '+237650000007', 'Douala', 'Akwa', 'Rue Joss', 'Beside bakery', null, null, 11, null, null),
    ('CD-2065', 'c1000000-0000-4000-8000-000000000008', 'green-bowl-cameroon', 'DELIVERY', 'COMPLETED', 4200, 500, 4700, 'Simon Abanda', '+237650000008', 'Buea', 'Molyko', 'Molyko Main Road', 'Near checkpoint', null, null, 12, null, null)
) as order_seed(
  order_number,
  customer_profile_id,
  restaurant_slug,
  fulfillment_type,
  status,
  subtotal_xaf,
  delivery_fee_xaf,
  total_xaf,
  delivery_name,
  delivery_phone,
  delivery_city,
  delivery_area,
  delivery_street_address,
  delivery_landmark,
  delivery_instructions,
  customer_note,
  days_ago,
  rejection_reason,
  cancellation_reason
)
join restaurants r on r.slug = order_seed.restaurant_slug
on conflict (order_number) do nothing;

insert into order_items (order_id, menu_item_id, item_name, unit_price_xaf, quantity, line_total_xaf)
select
  o.id,
  mi.id,
  mi.name,
  mi.price_xaf,
  item.quantity,
  mi.price_xaf * item.quantity
from (
  values
    ('CD-2048', 'ndole-with-plantain', 1), ('CD-2048', 'achu-with-yellow-soup', 1),
    ('CD-2049', 'beef-soya-skewers', 2),
    ('CD-2050', 'poulet-dg', 1),
    ('CD-2051', 'eru-and-waterfufu', 1), ('CD-2051', 'beans-and-fried-plantain', 1),
    ('CD-2052', 'achu-and-meat', 1), ('CD-2052', 'tea-and-puff-puff', 1),
    ('CD-2053', 'kondre-with-beef', 1), ('CD-2053', 'bean-beignets', 1),
    ('CD-2054', 'tomato-rice-with-fish', 1), ('CD-2054', 'tamarind-juice', 1),
    ('CD-2055', 'grilled-tilapia', 1),
    ('CD-2056', 'avocado-bean-bowl', 1), ('CD-2056', 'baobab-smoothie', 1),
    ('CD-2057', 'jollof-rice-and-chicken', 1), ('CD-2057', 'puff-puff-and-beans', 1),
    ('CD-2058', 'chicken-soya-plate', 1), ('CD-2058', 'ginger-pineapple-juice', 1), ('CD-2058', 'roasted-plantain-and-groundnuts', 1),
    ('CD-2059', 'barbecue-chicken', 1), ('CD-2059', 'baton-de-manioc-with-fish', 1),
    ('CD-2060', 'jollof-rice-family-plate', 1), ('CD-2060', 'spiced-chicken-brochettes', 1),
    ('CD-2061', 'pepper-soup-goat', 1), ('CD-2061', 'fresh-lime-juice', 1), ('CD-2061', 'beans-and-fried-plantain', 1),
    ('CD-2062', 'corn-fufu-and-njama-njama', 1), ('CD-2062', 'fresh-ginger-drink', 1), ('CD-2062', 'tea-and-puff-puff', 1),
    ('CD-2063', 'nkui-and-corn-fufu', 1), ('CD-2063', 'bean-beignets', 1), ('CD-2063', 'pineapple-juice', 1),
    ('CD-2064', 'okra-soup-and-garri', 1), ('CD-2064', 'accra-banana', 1),
    ('CD-2065', 'grilled-fish-salad', 1), ('CD-2065', 'baobab-smoothie', 1)
) as item(order_number, menu_item_slug, quantity)
join orders o on o.order_number = item.order_number
join menu_items mi on mi.slug = item.menu_item_slug and mi.restaurant_id = o.restaurant_id
on conflict do nothing;

insert into payments (order_id, method, status, amount_xaf, collected_at)
select
  o.id,
  'CASH_ON_DELIVERY',
  case
    when o.status = 'COMPLETED' then 'COLLECTED'
    when o.status in ('REJECTED', 'CANCELLED') then 'NOT_COLLECTED'
    else 'PENDING_COLLECTION'
  end::payment_status,
  o.total_xaf,
  case when o.status = 'COMPLETED' then coalesce(o.completed_at, now()) end
from orders o
where o.order_number between 'CD-2048' and 'CD-2065'
on conflict (order_id) do nothing;

insert into order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note, created_at)
select o.id, null, 'PLACED', null, 'CUSTOMER', 'Order placed through ChopDrop demo seed.', o.placed_at
from orders o
where o.order_number between 'CD-2048' and 'CD-2065'
on conflict do nothing;

insert into order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note, created_at)
select o.id, 'PLACED', o.status, null, 'VENDOR', 'Current demo order status snapshot.', o.placed_at + interval '20 minutes'
from orders o
where o.order_number between 'CD-2048' and 'CD-2065'
  and o.status not in ('PLACED', 'COMPLETED')
on conflict do nothing;

insert into order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role, note, created_at)
select o.id, 'DELIVERED', 'COMPLETED', null, 'VENDOR', 'Cash collected and order completed.', coalesce(o.completed_at, o.placed_at + interval '90 minutes')
from orders o
where o.order_number between 'CD-2048' and 'CD-2065'
  and o.status = 'COMPLETED'
on conflict do nothing;

insert into audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, metadata)
select '90000000-0000-4000-8000-000000000001', 'SUPER_ADMIN', 'VENDOR_APPROVED', 'vendor_profiles', vp.id, jsonb_build_object('seed', true)
from vendor_profiles vp
where vp.status = 'APPROVED'
on conflict do nothing;
