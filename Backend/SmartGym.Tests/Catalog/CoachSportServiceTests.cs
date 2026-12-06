using SmartGym.Application.Common.Exceptions;
using SmartGym.Application.Sports;
using SmartGym.Domain.Entities;

namespace SmartGym.Tests.Catalog;

public sealed class CoachSportServiceTests
{
    [Fact]
    public async Task ReplaceCoachSportsAsync_DeduplicatesAndAssignsActiveSports()
    {
        var coach = CreateCoach();
        var yoga = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var boxing = new Sport { Id = Guid.NewGuid(), Name = "Boxing", Status = true };

        var sportRepo = new InMemorySportStub(yoga, boxing);
        var coachSportRepo = new FakeCoachSportRepository(coach, sportRepo);
        var service = new CoachSportService(coachSportRepo, sportRepo);

        var result = await service.ReplaceCoachSportsAsync(
            coach.Id,
            new AssignCoachSportsRequest([yoga.Id, yoga.Id, boxing.Id]));

        Assert.Equal(coach.Id, result.CoachId);
        Assert.Equal(2, result.Sports.Count);
        Assert.True((await service.IsCoachQualifiedAsync(coach.Id, yoga.Id)).IsQualified);
    }

    [Fact]
    public async Task ReplaceCoachSportsAsync_WhenRemovingSportWithFutureClass_ThrowsConflict()
    {
        var coach = CreateCoach();
        var yoga = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var boxing = new Sport { Id = Guid.NewGuid(), Name = "Boxing", Status = true };

        var sportRepo = new InMemorySportStub(yoga, boxing);
        var coachSportRepo = new FakeCoachSportRepository(coach, sportRepo);
        coachSportRepo.Assigned[coach.Id].Add(yoga.Id);
        coachSportRepo.FutureClassPairs.Add((coach.Id, yoga.Id));

        var service = new CoachSportService(coachSportRepo, sportRepo);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.ReplaceCoachSportsAsync(coach.Id, new AssignCoachSportsRequest([boxing.Id])));
        Assert.Contains(yoga.Id, coachSportRepo.Assigned[coach.Id]);
    }

    [Fact]
    public async Task AssignSportToCoachAsync_RejectsInactiveSportOrInactiveCoach()
    {
        var activeCoach = CreateCoach(active: true);
        var inactiveCoach = CreateCoach(active: false);
        var activeSport = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };
        var inactiveSport = new Sport { Id = Guid.NewGuid(), Name = "Old Sport", Status = false };

        var sportRepo = new InMemorySportStub(activeSport, inactiveSport);
        var coachSportRepo = new FakeCoachSportRepository([activeCoach, inactiveCoach], sportRepo);
        var service = new CoachSportService(coachSportRepo, sportRepo);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            service.AssignSportToCoachAsync(activeCoach.Id, inactiveSport.Id));

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.AssignSportToCoachAsync(inactiveCoach.Id, activeSport.Id));
    }

    [Fact]
    public async Task RemoveSportFromCoachAsync_WhenFutureClassExists_ThrowsConflict()
    {
        var coach = CreateCoach();
        var yoga = new Sport { Id = Guid.NewGuid(), Name = "Yoga", Status = true };

        var sportRepo = new InMemorySportStub(yoga);
        var coachSportRepo = new FakeCoachSportRepository(coach, sportRepo);
        coachSportRepo.Assigned[coach.Id].Add(yoga.Id);
        coachSportRepo.FutureClassPairs.Add((coach.Id, yoga.Id));

        var service = new CoachSportService(coachSportRepo, sportRepo);

        await Assert.ThrowsAsync<ConflictException>(() =>
            service.RemoveSportFromCoachAsync(coach.Id, yoga.Id));
    }

    [Fact]
    public async Task GetSportCoachesAsync_HidesInactiveSportUnlessIncludeInactiveIsRequested()
    {
        var coach = CreateCoach();
        var inactiveSport = new Sport { Id = Guid.NewGuid(), Name = "Archived Sport", Status = false };

        var sportRepo = new InMemorySportStub(inactiveSport);
        var coachSportRepo = new FakeCoachSportRepository(coach, sportRepo);
        coachSportRepo.Assigned[coach.Id].Add(inactiveSport.Id);

        var service = new CoachSportService(coachSportRepo, sportRepo);

        await Assert.ThrowsAsync<NotFoundException>(() =>
            service.GetSportCoachesAsync(inactiveSport.Id, includeInactiveCoaches: false));

        var managerView = await service.GetSportCoachesAsync(inactiveSport.Id, includeInactiveCoaches: true);
        Assert.Single(managerView);
        Assert.Equal(coach.Id, managerView[0].CoachId);
    }

    private static Coach CreateCoach(bool active = true)
    {
        var userId = Guid.NewGuid();
        return new Coach
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Status = active,
            User = new User { Id = userId, FullName = "Coach Minh", Email = "minh@smartgym.com", Status = active }
        };
    }

    private sealed class InMemorySportStub(params Sport[] seed) : ISportRepository
    {
        public Dictionary<Guid, Sport> Items { get; } = seed.ToDictionary(x => x.Id);

        public Task<IReadOnlyList<Sport>> GetAllAsync(bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Sport>>(Items.Values.Where(x => includeInactive || x.Status).ToArray());

        public Task<Sport?> GetByIdAsync(Guid id, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult(Items.TryGetValue(id, out var sport) && (includeInactive || sport.Status) ? sport : null);

        public Task<IReadOnlyList<Sport>> GetByIdsAsync(IReadOnlyCollection<Guid> ids, bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Sport>>(Items.Values.Where(x => ids.Contains(x.Id) && (includeInactive || x.Status)).ToArray());

        public Task<bool> NameExistsAsync(string normalizedLowerName, Guid? excludeSportId = null, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task<bool> HasFutureActiveClassesAsync(Guid sportId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task<bool> HasAnyReferencesAsync(Guid sportId, CancellationToken cancellationToken = default) => Task.FromResult(false);
        public Task<IReadOnlyList<Package>> GetActiveSportPackagesAsync(Guid sportId, CancellationToken cancellationToken = default) => Task.FromResult<IReadOnlyList<Package>>([]);
        public Task AddAsync(Sport sport, CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task SaveChangesAsync(CancellationToken cancellationToken = default) => Task.CompletedTask;
        public Task DeleteAsync(Sport sport, CancellationToken cancellationToken = default) => Task.CompletedTask;
    }

    private sealed class FakeCoachSportRepository : ICoachSportRepository
    {
        private readonly Dictionary<Guid, Coach> _coaches;
        private readonly InMemorySportStub _sports;

        public FakeCoachSportRepository(Coach coach, InMemorySportStub sports)
            : this([coach], sports)
        {
        }

        public FakeCoachSportRepository(IEnumerable<Coach> coaches, InMemorySportStub sports)
        {
            _coaches = coaches.ToDictionary(x => x.Id);
            _sports = sports;
            Assigned = _coaches.Keys.ToDictionary(id => id, _ => new HashSet<Guid>());
        }

        public Dictionary<Guid, HashSet<Guid>> Assigned { get; }
        public HashSet<(Guid CoachId, Guid SportId)> FutureClassPairs { get; } = [];

        public Task<Coach?> GetCoachByIdAsync(Guid coachId, CancellationToken cancellationToken = default) =>
            Task.FromResult(_coaches.TryGetValue(coachId, out var coach) ? coach : null);

        public Task<IReadOnlyList<Coach>> GetAllCoachesAsync(bool includeInactive = false, CancellationToken cancellationToken = default) =>
            Task.FromResult<IReadOnlyList<Coach>>(
                _coaches.Values.Where(c => includeInactive || (c.Status && c.User.Status)).ToArray());

        public Task<IReadOnlyList<Sport>> GetAssignedSportsAsync(Guid coachId, bool includeInactiveSports = false, CancellationToken cancellationToken = default)
        {
            var ids = Assigned.TryGetValue(coachId, out var set) ? set : [];
            IReadOnlyList<Sport> result = _sports.Items.Values
                .Where(s => ids.Contains(s.Id) && (includeInactiveSports || s.Status))
                .OrderBy(s => s.Name)
                .ToArray();
            return Task.FromResult(result);
        }

        public Task<IReadOnlyList<Coach>> GetQualifiedCoachesBySportAsync(Guid sportId, bool includeInactiveCoaches = false, CancellationToken cancellationToken = default)
        {
            IReadOnlyList<Coach> result = _coaches.Values
                .Where(c => Assigned[c.Id].Contains(sportId) && (includeInactiveCoaches || (c.Status && c.User.Status)))
                .ToArray();
            return Task.FromResult(result);
        }

        public Task<bool> IsCoachQualifiedAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default)
        {
            var qualified = _coaches.TryGetValue(coachId, out var coach)
                && coach.Status
                && coach.User.Status
                && _sports.Items.TryGetValue(sportId, out var sport)
                && sport.Status
                && Assigned[coachId].Contains(sportId);
            return Task.FromResult(qualified);
        }

        public Task<bool> HasFutureActiveClassesAsync(Guid coachId, Guid sportId, DateTimeOffset nowUtc, CancellationToken cancellationToken = default) =>
            Task.FromResult(FutureClassPairs.Contains((coachId, sportId)));

        public Task ReplaceAssignmentsAsync(Guid coachId, IReadOnlyCollection<Guid> sportIds, CancellationToken cancellationToken = default)
        {
            Assigned[coachId] = sportIds.ToHashSet();
            return Task.CompletedTask;
        }

        public Task AddAssignmentAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default)
        {
            Assigned[coachId].Add(sportId);
            return Task.CompletedTask;
        }

        public Task<bool> RemoveAssignmentAsync(Guid coachId, Guid sportId, CancellationToken cancellationToken = default) =>
            Task.FromResult(Assigned.TryGetValue(coachId, out var set) && set.Remove(sportId));
    }
}
