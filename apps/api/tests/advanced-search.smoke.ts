import app from "../src/app";
import { prisma } from "../src/config/prisma";

const TEST_PORT = 4332;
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
    const emails: string[] = [];
    const profileIds: string[] = [];

    try {
        const svcs = await req("GET", "/api/master/services");
        const services = svcs.json?.data?.items ?? [];
        const logoDesign = services.find((s: { slug: string }) => s.slug === "logo-design");
        const photography = services.find((s: { slug: string }) => s.slug === "photography");

        // Helper
        const makeProfile = async (
            label: string,
            displayName: string,
            serviceId?: string,
            reviewRatings: number[] = [],
        ) => {
            const email = `adv_${label}_${stamp}@test.local`;
            emails.push(email);
            const reg = await req("POST", "/api/auth/register", {
                email,
                password: "TestPass123",
                role: "PROFILE_OWNER",
            });
            const token = reg.json?.data?.token as string;
            const p = await req("POST", "/api/profile", { displayName }, token);
            const profileId = p.json?.data?.id as string;
            profileIds.push(profileId);

            if (serviceId) {
                await req(
                    "POST",
                    `/api/profile/${profileId}/services`,
                    { serviceId },
                    token,
                );
            }

            // Add reviews from customer accounts
            for (const rating of reviewRatings) {
                const reviewEmail = `adv_rev_${label}_${Math.random().toString(36).slice(2, 8)}_${stamp}@test.local`;
                emails.push(reviewEmail);
                const rreg = await req("POST", "/api/auth/register", {
                    email: reviewEmail,
                    password: "TestPass123",
                    role: "CUSTOMER",
                });
                const rtoken = rreg.json?.data?.token as string;
                await req(
                    "POST",
                    `/api/profile/${profileId}/reviews`,
                    { rating, comment: `Rating ${rating}` },
                    rtoken,
                );
            }

            return { profileId, token };
        };

        // A: 5.0 avg, 2 reviews, logo-design
        const a = await makeProfile("a", `Alpha ${stamp}`, logoDesign.id, [5, 5]);

        // B: 4.0 avg, 1 review, logo-design
        const b = await makeProfile("b", `Beta ${stamp}`, logoDesign.id, [4]);

        // C: 4.8 avg, 3 reviews, logo-design
        const c = await makeProfile("c", `Gamma ${stamp}`, logoDesign.id, [5, 5, 4]);

        // D: no reviews, logo-design
        const d = await makeProfile("d", `Delta ${stamp}`, logoDesign.id, []);

        // E: photography (different service)
        const e = await makeProfile("e", `Epsilon ${stamp}`, photography.id, [5, 5, 5]);

        // Force views on B to test views sort
        await prisma.profileView.createMany({
            data: [
                { profileId: b.profileId, sessionId: `test-view-1-${stamp}` },
                { profileId: b.profileId, sessionId: `test-view-2-${stamp}` },
                { profileId: b.profileId, sessionId: `test-view-3-${stamp}` },
                { profileId: b.profileId, sessionId: `test-view-4-${stamp}` },
            ],
        });

        // ===== SORT BY RECENT =====
        const recent = await req("GET", `/api/profile?sortBy=recent&take=100`);
        checks.push(["sort recent → 200", recent.status === 200]);
        checks.push([
            "sort recent returns items",
            Array.isArray(recent.json?.data?.items),
        ]);

        // ===== SORT BY RATING =====
        const byRating = await req(
            "GET",
            `/api/profile?service=logo-design&sortBy=rating&take=100`,
        );
        checks.push(["sort by rating → 200", byRating.status === 200]);

        const ratingItems = byRating.json?.data?.items ?? [];
        const ratingIds = ratingItems.map((i: { id: string }) => i.id);

        // Only logo-design profiles: a, b, c, d (not e)
        const logoIds = [a.profileId, b.profileId, c.profileId, d.profileId];
        const logoResult = ratingIds.filter((id: string) => logoIds.includes(id));

        // Alpha (5.0) should be before Beta (4.0) and before Delta (0/none)
        const alphaIdx = ratingIds.indexOf(a.profileId);
        const betaIdx = ratingIds.indexOf(b.profileId);
        const deltaIdx = ratingIds.indexOf(d.profileId);

        checks.push([
            "Alpha (5.0) ranked above Beta (4.0)",
            alphaIdx >= 0 && betaIdx >= 0 && alphaIdx < betaIdx,
        ]);
        checks.push([
            "Alpha (5.0) ranked above Delta (no reviews)",
            alphaIdx >= 0 && deltaIdx >= 0 && alphaIdx < deltaIdx,
        ]);

        // Gamma (4.8) should be above Beta (4.0)
        const gammaIdx = ratingIds.indexOf(c.profileId);
        checks.push([
            "Gamma (4.8) above Beta (4.0)",
            gammaIdx >= 0 && betaIdx >= 0 && gammaIdx < betaIdx,
        ]);

        // ===== SORT BY REVIEWS COUNT =====
        const byReviews = await req(
            "GET",
            `/api/profile?service=logo-design&sortBy=reviews&take=100`,
        );
        checks.push(["sort by reviews → 200", byReviews.status === 200]);
        const reviewItems = byReviews.json?.data?.items ?? [];
        const reviewIds = reviewItems.map((i: { id: string }) => i.id);

        // Gamma has 3 reviews, Alpha has 2, Beta has 1, Delta has 0
        const gammaIdx2 = reviewIds.indexOf(c.profileId);
        const alphaIdx2 = reviewIds.indexOf(a.profileId);
        const betaIdx2 = reviewIds.indexOf(b.profileId);
        const deltaIdx2 = reviewIds.indexOf(d.profileId);

        checks.push([
            "Gamma (3 reviews) above Alpha (2 reviews)",
            gammaIdx2 >= 0 && alphaIdx2 >= 0 && gammaIdx2 < alphaIdx2,
        ]);
        checks.push([
            "Alpha (2) above Beta (1)",
            alphaIdx2 >= 0 && betaIdx2 >= 0 && alphaIdx2 < betaIdx2,
        ]);
        checks.push([
            "Beta (1) above Delta (0)",
            betaIdx2 >= 0 && deltaIdx2 >= 0 && betaIdx2 < deltaIdx2,
        ]);

        // ===== SORT BY VIEWS =====
        const byViews = await req(
            "GET",
            `/api/profile?service=logo-design&sortBy=views&take=100`,
        );
        checks.push(["sort by views → 200", byViews.status === 200]);
        const viewsItems = byViews.json?.data?.items ?? [];
        const viewsIds = viewsItems.map((i: { id: string }) => i.id);


        // Beta has 4 views — should be first among the logo-design test profiles
        const logoTestIds = [a.profileId, b.profileId, c.profileId, d.profileId];
        const testProfilesByViews = viewsIds.filter((id: string) =>
            logoTestIds.includes(id),
        );
        checks.push([
            "Beta (4 views) is first among test profiles",
            testProfilesByViews[0] === b.profileId,
        ]);

        // ===== MIN RATING FILTER =====
        const min4 = await req(
            "GET",
            `/api/profile?service=logo-design&minRating=4&take=100`,
        );
        checks.push(["minRating=4 → 200", min4.status === 200]);
        const min4Items = min4.json?.data?.items ?? [];
        const min4Ids = min4Items.map((i: { id: string }) => i.id);

        // Alpha (5.0), Beta (4.0), Gamma (4.8) match. Delta (no rating) excluded.
        checks.push([
            "minRating=4 includes Alpha",
            min4Ids.includes(a.profileId),
        ]);
        checks.push([
            "minRating=4 includes Beta (exactly 4.0)",
            min4Ids.includes(b.profileId),
        ]);
        checks.push([
            "minRating=4 includes Gamma",
            min4Ids.includes(c.profileId),
        ]);
        checks.push([
            "minRating=4 EXCLUDES Delta (no rating)",
            !min4Ids.includes(d.profileId),
        ]);

        // ===== MIN RATING 4.5 =====
        const min45 = await req(
            "GET",
            `/api/profile?service=logo-design&minRating=4.5&take=100`,
        );
        const min45Ids = (min45.json?.data?.items ?? []).map(
            (i: { id: string }) => i.id,
        );
        checks.push([
            "minRating=4.5 includes Alpha (5.0)",
            min45Ids.includes(a.profileId),
        ]);
        checks.push([
            "minRating=4.5 includes Gamma (4.8)",
            min45Ids.includes(c.profileId),
        ]);
        checks.push([
            "minRating=4.5 EXCLUDES Beta (4.0)",
            !min45Ids.includes(b.profileId),
        ]);

        // ===== COMBINED: minRating + sortBy rating =====
        const combo = await req(
            "GET",
            `/api/profile?service=logo-design&minRating=4&sortBy=rating&take=100`,
        );
        const comboIds = (combo.json?.data?.items ?? []).map(
            (i: { id: string }) => i.id,
        );
        // Among test profiles (Alpha 5.0, Gamma 4.8, Beta 4.0), ordering must hold:
        // Alpha before Gamma, Gamma before Beta
        const testComboIds = comboIds.filter((id: string) =>
            logoTestIds.includes(id),
        );
        const comboAlphaIdx = testComboIds.indexOf(a.profileId);
        const comboGammaIdx = testComboIds.indexOf(c.profileId);
        const comboBetaIdx = testComboIds.indexOf(b.profileId);

        checks.push([
            "combined: Alpha ranked above Gamma",
            comboAlphaIdx >= 0 && comboGammaIdx >= 0 && comboAlphaIdx < comboGammaIdx,
        ]);
        checks.push([
            "combined: Gamma ranked above Beta",
            comboGammaIdx >= 0 && comboBetaIdx >= 0 && comboGammaIdx < comboBetaIdx,
        ]);

        // ===== INVALID SORT BY =====
        const invalidSort = await req(
            "GET",
            `/api/profile?sortBy=invalid&take=10`,
        );
        checks.push([
            "invalid sortBy defaults gracefully",
            invalidSort.status === 200,
        ]);

        // ===== TOTAL COUNT =====
        checks.push([
            "minRating=4 total reflects filtered count",
            (min4.json?.data?.total ?? 0) >= 3,
        ]);

        // Cleanup
        for (const pid of profileIds) {
            await prisma.review.deleteMany({ where: { profileId: pid } });
            await prisma.serviceProfile.deleteMany({ where: { profileId: pid } });
            await prisma.profileView.deleteMany({ where: { profileId: pid } });
            await prisma.profile.deleteMany({ where: { id: pid } });
        }
        await prisma.user.deleteMany({ where: { email: { in: emails } } });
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