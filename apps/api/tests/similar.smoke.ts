import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4331;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

async function req(method: string, path: string, body?: unknown, token?: string) {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json().catch(() => null);
    return { status: res.status, json };
}

async function main() {
    const server = app.listen(TEST_PORT);
    await new Promise<void>((resolve) => server.once("listening", resolve));

    const checks: Array<[string, boolean]> = [];
    const stamp = Date.now();
    const createdEmails: string[] = [];
    const createdProfileIds: string[] = [];

    try {
        // Get master data
        const svcs = await req("GET", "/api/master/services");
        const services = svcs.json?.data?.items ?? [];
        const exp = await req("GET", "/api/master/expertise");
        const expertise = exp.json?.data?.items ?? [];

        const logoDesign = services.find((s: { slug: string }) => s.slug === "logo-design");
        const webDev = services.find((s: { slug: string }) => s.slug === "web-development");
        const photography = services.find((s: { slug: string }) => s.slug === "photography");
        const uxDesign = expertise.find((e: { slug: string }) => e.slug === "uiux-design");
        const brandId = expertise.find((e: { slug: string }) => e.slug === "brand-identity");

        checks.push(["master data loaded", !!logoDesign && !!webDev && !!uxDesign]);

        // Helper: create owner with profile
        const makeProfile = async (label: string, displayName: string) => {
            const email = `sim_${label}_${stamp}@test.local`;
            createdEmails.push(email);
            const reg = await req("POST", "/api/auth/register", {
                email,
                password: "TestPass123",
                role: "PROFILE_OWNER",
            });
            const token = reg.json?.data?.token as string;
            const p = await req(
                "POST",
                "/api/profile",
                { displayName, visibility: "public" },
                token,
            );
            const profileId = p.json?.data?.id as string;
            createdProfileIds.push(profileId);
            return { token, profileId };
        };

        // Target profile: has logo-design + ux-design
        const target = await makeProfile("target", `Target Designer ${stamp}`);
        await req(
            "POST",
            `/api/profile/${target.profileId}/services`,
            { serviceId: logoDesign.id },
            target.token,
        );
        await req(
            "POST",
            `/api/profile/${target.profileId}/expertise`,
            { expertiseId: uxDesign.id },
            target.token,
        );

        // Similar #1: shares both (logo-design + ux-design) → top match
        const sim1 = await makeProfile("sim1", `Similar One ${stamp}`);
        await req(
            "POST",
            `/api/profile/${sim1.profileId}/services`,
            { serviceId: logoDesign.id },
            sim1.token,
        );
        await req(
            "POST",
            `/api/profile/${sim1.profileId}/expertise`,
            { expertiseId: uxDesign.id },
            sim1.token,
        );

        // Similar #2: shares one (logo-design only)
        const sim2 = await makeProfile("sim2", `Similar Two ${stamp}`);
        await req(
            "POST",
            `/api/profile/${sim2.profileId}/services`,
            { serviceId: logoDesign.id },
            sim2.token,
        );

        // Similar #3: shares one (ux-design only)
        const sim3 = await makeProfile("sim3", `Similar Three ${stamp}`);
        await req(
            "POST",
            `/api/profile/${sim3.profileId}/expertise`,
            { expertiseId: uxDesign.id },
            sim3.token,
        );

        // Unrelated: photography + brand-identity
        const unrelated = await makeProfile("unrelated", `Unrelated ${stamp}`);
        await req(
            "POST",
            `/api/profile/${unrelated.profileId}/services`,
            { serviceId: photography.id },
            unrelated.token,
        );
        await req(
            "POST",
            `/api/profile/${unrelated.profileId}/expertise`,
            { expertiseId: brandId.id },
            unrelated.token,
        );

        // ===== FETCH SIMILAR =====
        const res = await req("GET", `/api/profile/${target.profileId}/similar`);
        checks.push(["similar → 200", res.status === 200]);
        checks.push([
            "similar returns items array",
            Array.isArray(res.json?.data?.items),
        ]);

        const items = res.json?.data?.items ?? [];
        const ids = items.map((i: { id: string }) => i.id);

        checks.push([
            "similar includes top match (sim1)",
            ids.includes(sim1.profileId),
        ]);
        checks.push([
            "similar includes sim2 (logo)",
            ids.includes(sim2.profileId),
        ]);
        checks.push([
            "similar includes sim3 (ux)",
            ids.includes(sim3.profileId),
        ]);
        checks.push([
            "similar EXCLUDES target itself",
            !ids.includes(target.profileId),
        ]);
        checks.push([
            "similar EXCLUDES unrelated",
            !ids.includes(unrelated.profileId),
        ]);

        // Sim1 should rank higher than sim2 and sim3 (has highest score)
        const sim1Index = ids.indexOf(sim1.profileId);
        const sim2Index = ids.indexOf(sim2.profileId);
        const sim3Index = ids.indexOf(sim3.profileId);

        checks.push([
            "sim1 ranked higher than sim2",
            sim1Index >= 0 && sim2Index >= 0 && sim1Index < sim2Index,
        ]);
        checks.push([
            "sim1 ranked higher than sim3",
            sim1Index >= 0 && sim3Index >= 0 && sim1Index < sim3Index,
        ]);

        // Full profile data present
        const firstItem = items[0];
        checks.push([
            "similar item has full data (services, expertise, locations)",
            Array.isArray(firstItem?.services) &&
            Array.isArray(firstItem?.expertise) &&
            Array.isArray(firstItem?.locations),
        ]);
        checks.push([
            "similar item has ratingAverage field",
            "ratingAverage" in firstItem,
        ]);

        // Limit parameter
        const limited = await req(
            "GET",
            `/api/profile/${target.profileId}/similar?limit=1`,
        );
        checks.push([
            "limit=1 returns 1 item",
            (limited.json?.data?.items ?? []).length === 1,
        ]);

        // Invalid profile
        const invalid = await req("GET", "/api/profile/nonexistent/similar");
        checks.push(["invalid profile → 404", invalid.status === 404]);

        // Profile with no services/expertise — fallback to recent
        const emptyProfile = await makeProfile("empty", `Empty Owner ${stamp}`);
        const fallback = await req(
            "GET",
            `/api/profile/${emptyProfile.profileId}/similar`,
        );
        checks.push(["fallback → 200", fallback.status === 200]);
        checks.push([
            "fallback returns array",
            Array.isArray(fallback.json?.data?.items),
        ]);

        // Cleanup
        for (const pid of createdProfileIds) {
            await prisma.review.deleteMany({ where: { profileId: pid } });
            await prisma.serviceProfile.deleteMany({ where: { profileId: pid } });
            await prisma.expertiseProfile.deleteMany({ where: { profileId: pid } });
            await prisma.profileConnection.deleteMany({ where: { profileId: pid } });
            await prisma.profileView.deleteMany({ where: { profileId: pid } });
            await prisma.savedProfile.deleteMany({ where: { profileId: pid } });
            await prisma.protectedContact.deleteMany({ where: { profileId: pid } });
            await prisma.profile.deleteMany({ where: { id: pid } });
        }
        await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
    } finally {
        await prisma.$disconnect();
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    let allPassed = true;
    for (const [name, ok] of checks) {
        console.log(`${name}: ${ok ? "PASS" : "FAIL"}`);
        if (!ok) allPassed = false;
    }
    console.log(allPassed ? "ALL CHECKS PASSED" : "SOME CHECKS FAILED");
    process.exit(allPassed ? 0 : 1);
}

main().catch(async (err) => {
    console.error("SMOKE TEST CRASHED:", err instanceof Error ? err.message : err);
    try {
        await prisma.$disconnect();
    } catch {
        /* ignore */
    }
    process.exit(1);
});