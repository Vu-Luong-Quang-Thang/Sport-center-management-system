using System.Data;
using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using SmartGym.Application.Classes;
using SmartGym.Domain.Bookings;
using SmartGym.Infrastructure.Persistence;

namespace SmartGym.Infrastructure.Classes;

public sealed class SchedulingReferenceReader(SmartGymDbContext db) : ISchedulingReferenceReader
{
    public async Task<SportReference?> GetSportAsync(Guid sportId, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return null;

        return await ExecuteSingleAsync(
            "SELECT id, name, status FROM public.sports WHERE id = @id LIMIT 1;",
            [("id", sportId)],
            reader => new SportReference(
                reader.GetGuid(0),
                reader.GetString(1),
                reader.GetBoolean(2)),
            cancellationToken);
    }

    public async Task<FacilityReference?> GetFacilityAsync(Guid facilityId, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return null;

        return await ExecuteSingleAsync(
            "SELECT id, name, status FROM public.facilities WHERE id = @id LIMIT 1;",
            [("id", facilityId)],
            reader => new FacilityReference(
                reader.GetGuid(0),
                reader.GetString(1),
                reader.GetBoolean(2)),
            cancellationToken);
    }

    public async Task<CoachReference?> GetCoachAsync(Guid coachId, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return null;

        return await ExecuteSingleAsync(
            """
            SELECT c.id, c.user_id, COALESCE(u.full_name, 'Coach') AS full_name, c.status
            FROM public.coaches c
            LEFT JOIN public.users u ON u.id = c.user_id
            WHERE c.id = @id
            LIMIT 1;
            """,
            [("id", coachId)],
            reader => new CoachReference(
                reader.GetGuid(0),
                reader.IsDBNull(1) ? null : reader.GetGuid(1),
                reader.GetString(2),
                reader.GetBoolean(3)),
            cancellationToken);
    }

    public async Task<CoachReference?> GetCoachByUserIdAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return null;

        return await ExecuteSingleAsync(
            """
            SELECT c.id, c.user_id, COALESCE(u.full_name, 'Coach') AS full_name, c.status
            FROM public.coaches c
            LEFT JOIN public.users u ON u.id = c.user_id
            WHERE c.user_id = @userId
            LIMIT 1;
            """,
            [("userId", userId)],
            reader => new CoachReference(
                reader.GetGuid(0),
                reader.IsDBNull(1) ? null : reader.GetGuid(1),
                reader.GetString(2),
                reader.GetBoolean(3)),
            cancellationToken);
    }

    public async Task<bool> HasCoachSportSpecializationAsync(
        Guid coachId,
        Guid sportId,
        CancellationToken cancellationToken = default)
    {
        if (!db.Database.IsRelational())
            return false;

        var hit = await ExecuteSingleAsync<int?>(
            "SELECT 1 FROM public.coach_sports WHERE coach_id = @coachId AND sport_id = @sportId LIMIT 1;",
            [("coachId", coachId), ("sportId", sportId)],
            reader => reader.GetInt32(0),
            cancellationToken);

        return hit.HasValue;
    }

    public Task<IReadOnlyDictionary<Guid, string>> GetSportNamesAsync(
        IReadOnlyCollection<Guid> sportIds,
        CancellationToken cancellationToken = default) =>
        GetNameMapAsync(
            "SELECT id, name FROM public.sports WHERE id = ANY(@ids);",
            sportIds,
            cancellationToken);

    public Task<IReadOnlyDictionary<Guid, string>> GetFacilityNamesAsync(
        IReadOnlyCollection<Guid> facilityIds,
        CancellationToken cancellationToken = default) =>
        GetNameMapAsync(
            "SELECT id, name FROM public.facilities WHERE id = ANY(@ids);",
            facilityIds,
            cancellationToken);

    public Task<IReadOnlyDictionary<Guid, string>> GetCoachNamesAsync(
        IReadOnlyCollection<Guid> coachIds,
        CancellationToken cancellationToken = default) =>
        GetNameMapAsync(
            """
            SELECT c.id, COALESCE(u.full_name, 'Coach') AS full_name
            FROM public.coaches c
            LEFT JOIN public.users u ON u.id = c.user_id
            WHERE c.id = ANY(@ids);
            """,
            coachIds,
            cancellationToken);

    public async Task<IReadOnlyDictionary<Guid, RoomReference>> GetRoomsAsync(
        IReadOnlyCollection<Guid> roomIds,
        CancellationToken cancellationToken = default)
    {
        if (roomIds.Count == 0 || !db.Database.IsRelational())
            return new Dictionary<Guid, RoomReference>();

        var result = new Dictionary<Guid, RoomReference>();
        await WithOpenConnectionAsync(async (connection, ct) =>
        {
            await using var command = connection.CreateCommand();
            command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
            command.CommandText = "SELECT id, name, max_capacity FROM public.rooms WHERE status = TRUE AND id = ANY(@ids);";
            AddParameter(command, "ids", roomIds.ToArray());

            await using var reader = await command.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                var room = new RoomReference(reader.GetGuid(0), reader.GetString(1), reader.GetInt32(2));
                result[room.Id] = room;
            }
        }, cancellationToken);

        return result;
    }

    public async Task<IReadOnlyList<EnrolledMemberSummary>> GetEnrolledMembersAsync(
        Guid classId,
        CancellationToken cancellationToken = default)
    {
        var rows = await (
            from booking in db.ClassBookings.AsNoTracking()
            join user in db.Users.AsNoTracking() on booking.UserId equals user.Id into usersGroup
            from user in usersGroup.DefaultIfEmpty()
            where booking.ClassId == classId &&
                  (booking.Status == BookingStatus.Pending ||
                   booking.Status == BookingStatus.Confirmed ||
                   booking.Status == BookingStatus.Waiting)
            orderby booking.CreatedAt
            select new
            {
                booking.UserId,
                FullName = user != null ? user.FullName : "Member",
                MemberCode = user != null ? user.MemberCode : null,
                booking.Status
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new EnrolledMemberSummary(
            x.UserId,
            x.FullName,
            x.MemberCode,
            x.Status.ToString().ToLowerInvariant())).ToArray();
    }

    private async Task<IReadOnlyDictionary<Guid, string>> GetNameMapAsync(
        string sql,
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken)
    {
        if (ids.Count == 0 || !db.Database.IsRelational())
            return new Dictionary<Guid, string>();

        var result = new Dictionary<Guid, string>();
        await WithOpenConnectionAsync(async (connection, ct) =>
        {
            await using var command = connection.CreateCommand();
            command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
            command.CommandText = sql;
            AddParameter(command, "ids", ids.ToArray());

            await using var reader = await command.ExecuteReaderAsync(ct);
            while (await reader.ReadAsync(ct))
            {
                if (!reader.IsDBNull(0) && !reader.IsDBNull(1))
                    result[reader.GetGuid(0)] = reader.GetString(1);
            }
        }, cancellationToken);

        return result;
    }

    private async Task<T?> ExecuteSingleAsync<T>(
        string sql,
        IReadOnlyList<(string Name, object Value)> parameters,
        Func<DbDataReader, T> map,
        CancellationToken cancellationToken)
    {
        T? result = default;
        await WithOpenConnectionAsync(async (connection, ct) =>
        {
            await using var command = connection.CreateCommand();
            command.Transaction = db.Database.CurrentTransaction?.GetDbTransaction();
            command.CommandText = sql;
            foreach (var (name, value) in parameters)
                AddParameter(command, name, value);

            await using var reader = await command.ExecuteReaderAsync(ct);
            if (await reader.ReadAsync(ct))
                result = map(reader);
        }, cancellationToken);

        return result;
    }

    private async Task WithOpenConnectionAsync(
        Func<DbConnection, CancellationToken, Task> action,
        CancellationToken cancellationToken)
    {
        var connection = db.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;

        if (shouldClose)
            await connection.OpenAsync(cancellationToken);

        try
        {
            await action(connection, cancellationToken);
        }
        finally
        {
            if (shouldClose && connection.State == ConnectionState.Open)
                await connection.CloseAsync();
        }
    }

    private static void AddParameter(DbCommand command, string name, object value)
    {
        var parameter = command.CreateParameter();
        parameter.ParameterName = $"@{name}";
        parameter.Value = value;
        command.Parameters.Add(parameter);
    }
}
