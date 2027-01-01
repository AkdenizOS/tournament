/** Aramada "Kog'Maw" için "kogmaw", "Jarvan IV" için "jarvan" yeter; ı ve i ayrımı aranmaz. */
export const plain = (text: string) => text.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[^a-z0-9]/g, "");
