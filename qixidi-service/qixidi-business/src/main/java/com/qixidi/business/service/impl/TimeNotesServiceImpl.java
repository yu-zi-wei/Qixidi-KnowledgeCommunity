package com.qixidi.business.service.impl;

import cn.hutool.core.bean.BeanUtil;
import cn.hutool.core.collection.CollectionUtil;
import cn.hutool.core.date.DatePattern;
import cn.hutool.core.date.LocalDateTimeUtil;
import cn.hutool.core.util.StrUtil;
import cn.hutool.http.HttpStatus;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.light.core.core.page.TableDataInfo;
import com.light.core.enums.MsgEnums;
import com.light.exception.ServiceException;
import com.qixidi.auth.domain.entity.TripartiteUser;
import com.qixidi.auth.domain.enums.UserRoleEnums;
import com.qixidi.auth.helper.LoginHelper;
import com.qixidi.business.domain.bo.timeNotes.TimeNotesBo;
import com.qixidi.business.domain.bo.timeNotes.TimeNotesSearchBo;
import com.qixidi.business.domain.entity.TimeNotes;
import com.qixidi.business.domain.entity.fabulous.FabulousRecord;
import com.qixidi.business.domain.vo.TimeNotesAdminVo;
import com.qixidi.business.domain.vo.TimeNotesInfoVo;
import com.qixidi.business.domain.vo.TimeNotesVo;
import com.qixidi.business.mapper.TimeNotesMapper;
import com.qixidi.business.mapper.fabulous.FabulousRecordMapper;
import com.qixidi.business.mapper.TripartiteUserMapper;
import com.qixidi.business.service.ITripartiteUserService;
import com.qixidi.business.service.TimeNotesService;
import com.qixidi.business.service.album.IAlbumService;
import com.light.core.core.domain.PageQuery;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * @author zi-wei
 * @create 2025/3/26 10:09
 */
@Slf4j
@RequiredArgsConstructor
@Service
public class TimeNotesServiceImpl implements TimeNotesService {

    private final TimeNotesMapper timeNotesMapper;
    private final TripartiteUserMapper tripartiteUserMapper;
    private final IAlbumService albumService;
    private final ITripartiteUserService tripartiteUserService;
    private final FabulousRecordMapper fabulousRecordMapper;

    @Transactional(rollbackFor = Exception.class)
    @Override
    public Long add(TimeNotesBo bo) {
        TripartiteUser tripartiteUser = LoginHelper.getTripartiteUser();
        if (!UserRoleEnums.getAdvancedRoleList().contains(tripartiteUser.getRoleId())) {
            throw new ServiceException(MsgEnums.NOT_CREATOR);
        }
        TimeNotes timeNotes = BeanUtil.copyProperties(bo, TimeNotes.class);
        timeNotes.setUid(tripartiteUser.getUuid());
        timeNotesMapper.insert(timeNotes);
        syncAlbumQuietly(timeNotes);
        // MCP tool 需要拿 id 做后续更新；唯一调用方 Controller 忽略返回值，源兼容
        return timeNotes.getId();
    }

    @Override
    public void update(TimeNotesBo bo) {
        TripartiteUser tripartiteUser = LoginHelper.getTripartiteUser();
        if (!UserRoleEnums.getAdvancedRoleList().contains(tripartiteUser.getRoleId())) {
            throw new ServiceException(MsgEnums.NOT_CREATOR);
        }
        TimeNotes existing = timeNotesMapper.selectById(bo.getId());
        if (existing != null) {
            checkOwnership(existing.getUid());
        }
        TimeNotes timeNotes = BeanUtil.copyProperties(bo, TimeNotes.class);
        timeNotesMapper.updateById(timeNotes);
        // 以库中最新数据为准重新解析（bo 可能不带 uid；内容被清空时同步清空相册）
        TimeNotes updated = timeNotesMapper.selectById(bo.getId());
        if (updated != null) {
            syncAlbumQuietly(updated);
        }
    }

    @Transactional(rollbackFor = Exception.class)
    @Override
    public void delete(Long id) {
        TimeNotes existing = timeNotesMapper.selectById(id);
        if (existing != null) {
            checkOwnership(existing.getUid());
        }
        timeNotesMapper.deleteById(id);
        try {
            albumService.removeBySource(IAlbumService.SOURCE_TIME_NOTES, id);
        } catch (Exception e) {
            log.warn("删除小记相册记录失败, noteId={}: {}", id, e.getMessage());
        }
    }

    /**
     * 前台链路属主校验：前台用户仅可操作自己的小记；后台 sys_user 链路（无前台会话）放行
     */
    private void checkOwnership(String ownerUid) {
        TripartiteUser user = LoginHelper.getTripartiteUser();
        if (user != null && !user.getUuid().equals(ownerUid)) {
            throw new ServiceException("无权操作他人内容");
        }
    }

    /**
     * 解析小记内容图片入相册，失败不影响小记主流程
     */
    private void syncAlbumQuietly(TimeNotes timeNotes) {
        try {
            albumService.syncImages(IAlbumService.SOURCE_TIME_NOTES,
                    timeNotes.getId(), timeNotes.getUid(), timeNotes.getRecordTime(), timeNotes.getContent());
        } catch (Exception e) {
            log.warn("小记图片解析入相册失败, noteId={}: {}", timeNotes.getId(), e.getMessage());
        }
    }

    @Override
    public TableDataInfo<TimeNotesVo> list(TimeNotesSearchBo bo, Page<TimeNotes> build) {
        LambdaQueryWrapper<TimeNotes> lambdaQueryWrapper = new LambdaQueryWrapper<TimeNotes>()
                .select(TimeNotes::getId, TimeNotes::getTitle, TimeNotes::getRecordTime, TimeNotes::getContent)
                .like(bo.getTitle() != null, TimeNotes::getTitle, bo.getTitle())
                .eq(bo.getUid() != null, TimeNotes::getUid, bo.getUid())
                .orderByDesc(TimeNotes::getRecordTime);
        Page<TimeNotes> timeNotesPage = timeNotesMapper.selectPage(build, lambdaQueryWrapper);
        List<TimeNotes> records = timeNotesPage.getRecords();
        TableDataInfo tableDataInfo = new TableDataInfo();
        if (CollectionUtil.isEmpty(records)) return tableDataInfo;
        Map<String, List<TimeNotes>> collect = new HashMap<>();
        for (TimeNotes item : records) {
            if (StrUtil.isNotEmpty(item.getContent()) && !"".equals(item.getContent())) {
                item.setIsContent(true);
            }
            String recordTime = LocalDateTimeUtil.format(item.getRecordTime(), DatePattern.NORM_MONTH_PATTERN);
            collect.computeIfAbsent(recordTime, v -> new ArrayList<>()).add(item);
        }
        //对key 按时间降序排序
        List<Map.Entry<String, List<TimeNotes>>> entryList = new ArrayList<>(collect.entrySet());
        // 定义时间格式化器
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("yyyy-MM");
        entryList.sort((o1, o2) -> {
            YearMonth yearMonth1 = YearMonth.parse(o1.getKey(), formatter);
            YearMonth yearMonth2 = YearMonth.parse(o2.getKey(), formatter);
            return yearMonth2.compareTo(yearMonth1);
        });

        List<TimeNotesVo> list = new ArrayList<>();
        for (Map.Entry<String, List<TimeNotes>> entry : entryList) {
            TimeNotesVo timeNotesVo = new TimeNotesVo(entry.getKey(), entry.getValue());
            list.add(timeNotesVo);
        }
        tableDataInfo.setTotal(timeNotesPage.getTotal());
        tableDataInfo.setCode(HttpStatus.HTTP_OK);
        tableDataInfo.setRows(list);
        return tableDataInfo;
    }

    @Override
    public TimeNotesInfoVo getInfo(Long id) {
        String uid = LoginHelper.getTripartiteUuid();
        TimeNotes timeNotes = timeNotesMapper.selectById(id);
        if (timeNotes == null) {
            return null;
        }
        TimeNotesInfoVo timeNotesInfoVo = BeanUtil.copyProperties(timeNotes, TimeNotesInfoVo.class);
        if (uid != null && uid.equals(timeNotes.getUid())) {
            timeNotesInfoVo.setIsAuthor(0);
        }
        // 点赞数（type=2 实时聚合）+ 当前用户是否已赞
        timeNotesInfoVo.setLikeTimes(fabulousRecordMapper.selectCount(new LambdaQueryWrapper<FabulousRecord>()
                .eq(FabulousRecord::getTypeId, id)
                .eq(FabulousRecord::getType, 2)));
        if (uid != null) {
            Long liked = fabulousRecordMapper.selectCount(new LambdaQueryWrapper<FabulousRecord>()
                    .eq(FabulousRecord::getTypeId, id)
                    .eq(FabulousRecord::getType, 2)
                    .eq(FabulousRecord::getUid, uid));
            timeNotesInfoVo.setIsLiked(liked != null && liked > 0 ? 0 : 1);
        }
        return timeNotesInfoVo;
    }

    @Override
    public Page<TimeNotes> searchForAgent(String uid, String title, String content,
                                          LocalDate beginDate, LocalDate endDate, Page<TimeNotes> page) {
        LambdaQueryWrapper<TimeNotes> lqw = new LambdaQueryWrapper<TimeNotes>()
            .select(TimeNotes::getId, TimeNotes::getTitle, TimeNotes::getContent, TimeNotes::getRecordTime)
            .eq(TimeNotes::getUid, uid)
            .like(StrUtil.isNotBlank(title), TimeNotes::getTitle, title)
            .like(StrUtil.isNotBlank(content), TimeNotes::getContent, content)
            .ge(beginDate != null, TimeNotes::getRecordTime, beginDate)
            .le(endDate != null, TimeNotes::getRecordTime, endDate)
            .orderByDesc(TimeNotes::getRecordTime);
        return timeNotesMapper.selectPage(page, lqw);
    }

    @Override
    public TableDataInfo<TimeNotes> queryList(TimeNotesSearchBo bo, Page<TimeNotes> build) {
        Page<TimeNotes> timeNotesPage = timeNotesMapper.selectPage(build, new LambdaQueryWrapper<TimeNotes>()
                .select(TimeNotes::getId, TimeNotes::getTitle, TimeNotes::getRecordTime, TimeNotes::getContent)
                .eq(TimeNotes::getUid, LoginHelper.getTripartiteUuid())
                .like(bo.getTitle() != null, TimeNotes::getTitle, bo.getTitle())
                // 记录日期范围（含两端；record_time 是 date 列）
                .ge(bo.getBeginDate() != null, TimeNotes::getRecordTime, bo.getBeginDate())
                .le(bo.getEndDate() != null, TimeNotes::getRecordTime, bo.getEndDate())
                .orderByDesc(TimeNotes::getRecordTime));
        List<TimeNotes> records = timeNotesPage.getRecords();
        for (TimeNotes item : records) {
            if (StrUtil.isNotEmpty(item.getContent())) {
                item.setIsContent(true);
            }
        }
        return TableDataInfo.build(timeNotesPage);
    }

    @Override
    public TableDataInfo<TimeNotesAdminVo> adminQueryPageList(TimeNotesSearchBo bo, PageQuery pageQuery) {
        // 作者昵称搜索：用户域查 uuid 集合后 in（空命中短路返回空页）
        List<String> nicknameUids = null;
        if (StrUtil.isNotBlank(bo.getNickname())) {
            nicknameUids = tripartiteUserService.getUidsByNickname(bo.getNickname());
            if (nicknameUids.isEmpty()) {
                return TableDataInfo.build(new Page<>(pageQuery.getPageNum(), pageQuery.getPageSize()));
            }
        }
        // SearchBo.uid 是 Long 遗留类型，实际小记 uid 为 uuid 字符串，非空时转换匹配
        String uidCond = bo.getUid() != null ? String.valueOf(bo.getUid()) : null;
        Page<TimeNotes> page = timeNotesMapper.selectPage(pageQuery.build(), new LambdaQueryWrapper<TimeNotes>()
                .like(StrUtil.isNotBlank(bo.getTitle()), TimeNotes::getTitle, bo.getTitle())
                .eq(uidCond != null, TimeNotes::getUid, uidCond)
                .in(nicknameUids != null, TimeNotes::getUid, nicknameUids)
                .orderByDesc(TimeNotes::getRecordTime));
        List<TimeNotes> records = page.getRecords();
        TableDataInfo<TimeNotesAdminVo> tableDataInfo = new TableDataInfo<>();
        if (CollectionUtil.isEmpty(records)) {
            return tableDataInfo;
        }
        // 批量 fill 作者昵称/头像
        Set<String> uids = records.stream().map(TimeNotes::getUid).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<String, TripartiteUser> userMap = uids.isEmpty() ? Map.of()
                : tripartiteUserMapper.selectBatchIds(uids).stream()
                        .collect(Collectors.toMap(TripartiteUser::getUuid, Function.identity(), (a, b) -> a));
        List<TimeNotesAdminVo> rows = new ArrayList<>();
        for (TimeNotes item : records) {
            TimeNotesAdminVo vo = new TimeNotesAdminVo();
            vo.setId(item.getId());
            vo.setTitle(item.getTitle());
            vo.setContent(item.getContent());
            vo.setUid(item.getUid());
            vo.setRecordTime(item.getRecordTime());
            TripartiteUser user = userMap.get(item.getUid());
            if (user != null) {
                vo.setNickname(user.getNickname());
                vo.setAvatar(user.getAvatar());
            }
            rows.add(vo);
        }
        tableDataInfo.setTotal(page.getTotal());
        tableDataInfo.setCode(HttpStatus.HTTP_OK);
        tableDataInfo.setRows(rows);
        return tableDataInfo;
    }

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void deleteByIds(List<Long> ids) {
        if (CollectionUtil.isEmpty(ids)) {
            return;
        }
        timeNotesMapper.deleteByIds(ids);
        // 相册清理走单条链路（quietly 不影响主流程；removeBySource 无批量接口）
        for (Long id : ids) {
            try {
                albumService.removeBySource(IAlbumService.SOURCE_TIME_NOTES, id);
            } catch (Exception e) {
                log.warn("删除小记相册记录失败, noteId={}: {}", id, e.getMessage());
            }
        }
    }
}
