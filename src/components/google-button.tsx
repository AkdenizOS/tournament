import { signInGoogle } from "@/actions";

export function GoogleButton({ invite }: { invite?: string | null }) {
  return <form action={signInGoogle}>{invite && <input type="hidden" name="davet" value={invite} />}<button className="google">
    <svg viewBox="0 0 48 48" aria-hidden><path fill="#4285F4" d="M45.1 24.5c0-1.600-.1-3.100-.4-4.500H24v8.500h11.800a10.100 10.100 0 0 1-4.400 6.600v5.500h7.100c4.200-3.800 6.600-9.500 6.600-16.100z" /><path fill="#34A853" d="M24 46c5.900 0 10.900-2 14.500-5.400l-7.100-5.500c-2 1.300-4.500 2.100-7.400 2.100-5.700 0-10.500-3.800-12.200-9H4.500v5.700A22 22 0 0 0 24 46z" /><path fill="#FBBC05" d="M11.800 28.200a13.200 13.200 0 0 1 0-8.400v-5.700H4.500a22 22 0 0 0 0 19.800z" /><path fill="#EA4335" d="M24 10.800c3.200 0 6.100 1.100 8.400 3.300l6.300-6.300A22 22 0 0 0 4.500 14.100l7.300 5.700c1.700-5.200 6.500-9 12.200-9z" /></svg>
    Google ile devam et</button></form>;
}
