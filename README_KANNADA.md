# NAMMA OORU – ವೆಬ್‌ಸೈಟ್ ಪ್ರಾರಂಭಿಕ ಫೈಲ್‌ಗಳು

ಇದು React + Vite + Supabase ಆಧಾರಿತ ಮೊಬೈಲ್-ಸ್ನೇಹಿ starter project.

## ಈಗಿರುವ ವೈಶಿಷ್ಟ್ಯಗಳು
- ಕನ್ನಡ / English switch
- Shops, Services, Jobs, Buy & Sell ವಿಭಾಗಗಳು
- ಹುಡುಕಾಟ
- Phone ಮತ್ತು WhatsApp ಸಂಪರ್ಕ
- ಹೊಸ ಮಾಹಿತಿ ಸಲ್ಲಿಸುವ ಫಾರ್ಮ್
- Supabase ಸಂಪರ್ಕಿಸಿದಾಗ ಹೊಸ listing `pending` ಆಗಿ database ಗೆ ಸೇರುತ್ತದೆ
- ಸಾರ್ವಜನಿಕರಿಗೆ `approved` listing ಮಾತ್ರ ಕಾಣುತ್ತದೆ

## ಮೊಬೈಲ್‌ನಿಂದ ಮುಂದಿನ ಹಂತಗಳು
1. ZIP ಫೈಲ್ extract ಮಾಡಿ.
2. GitHub account ತೆರೆಯಿರಿ; ಹೊಸ repository ರಚಿಸಿ.
3. ಈ project ಫೈಲ್‌ಗಳನ್ನು repository ಗೆ upload ಮಾಡಿ.
4. Supabase ನಲ್ಲಿ ಹೊಸ project ರಚಿಸಿ.
5. Supabase SQL Editor ನಲ್ಲಿ `supabase/schema.sql` ಒಳಗಿನ SQL ಅನ್ನು run ಮಾಡಿ.
6. Supabase Project Settings → API ಯಿಂದ Project URL ಮತ್ತು anon/publishable key ಪಡೆಯಿರಿ.
7. Vercel ನಲ್ಲಿ GitHub repository import ಮಾಡಿ.
8. Vercel Environment Variables ನಲ್ಲಿ:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   ಸೇರಿಸಿ; Deploy ಮಾಡಿ.

## ಮುಖ್ಯ ಸುರಕ್ಷತಾ ಸೂಚನೆ
- Supabase `service_role` key ಅನ್ನು frontend ಅಥವಾ ಸಾರ್ವಜನಿಕ repository ಗೆ ಎಂದಿಗೂ ಹಾಕಬೇಡಿ.
- ಈ starter ನಲ್ಲಿ admin approval interface ಇನ್ನೂ ಸೇರಿಲ್ಲ. ಪ್ರಾರಂಭದಲ್ಲಿ Supabase Dashboard ನಿಂದ ಪರಿಶೀಲಿಸಿ status ಅನ್ನು `approved` ಮಾಡಿ.
- ನೈಜ launch ಮೊದಲು admin authentication, spam protection, privacy policy, terms, backup ಮತ್ತು moderation ಸೇರಿಸಬೇಕು.
- Supabase Free ಯೋಜನೆಯಲ್ಲಿ ಒಂದು ವಾರ inactivity ಇದ್ದರೆ project pause ಆಗಬಹುದು; ನಿರಂತರ ಸಾರ್ವಜನಿಕ ಬಳಕೆಗೆ ಅದರ ಮಿತಿಗಳನ್ನು ಗಮನಿಸಿ.

## ವೆಚ್ಚ
ಆರಂಭದಲ್ಲಿ Vercel Hobby ಮತ್ತು Supabase Free ಬಳಸಿ hosting/database ವೆಚ್ಚವನ್ನು ಶೂನ್ಯದಲ್ಲಿ ಇರಿಸಬಹುದು. Custom domain ಬೇಕಾದರೆ ಅದರ ಪ್ರಸ್ತುತ renewal ಬೆಲೆಯನ್ನೂ ಪರಿಶೀಲಿಸಿ. Domain ಖರೀದಿಸುವ ಮೊದಲು ಹೆಸರು ಲಭ್ಯವಿದೆಯೇ ಎಂದು ಪರಿಶೀಲಿಸಿ.
