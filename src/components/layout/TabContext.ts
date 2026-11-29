import { createContext, useContext } from 'react';

// true jika komponen berada di tab yang sedang aktif.
// Default true agar komponen di luar workspace tab (mis. halaman Login) tetap normal.
export const TabActiveContext = createContext<boolean>(true);

export const useIsTabActive = () => useContext(TabActiveContext);
